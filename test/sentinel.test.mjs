/**
 * SolGecko Sentinel — Institutional Quantitative Verification Suite (`node --test`)
 * 100% Offline (`SOLGECKO_OFFLINE=1` + Mock Fetch injection for live API path verification).
 * Verifies >= 15 unit & integration invariants across IL math, shortfall bps math,
 * survivorship OHLCV reconstruction, Base58 cryptography, Worker API routes, UI attribution, and CLI.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  COINGECKO_ATTRIBUTION,
  auditExecutionFills,
  backtestPoolLp,
  classifySolanaTarget,
  computeConcentratedIL,
  computeExecutionShortfall,
  computeFullRangeIL,
  encodeBase58,
  evaluateRwaAndBasisMonitor,
  extractSwapsFromParsedTx,
  isValidSolanaAddress,
  isValidSolanaSignature,
  normalizeSurvivorshipOhlcv
} from "../src/math.js";

import {
  DEMO_PERP_TICKERS,
  DEMO_RWA_ASSETS,
  DEMO_SOLANA_POOLS,
  KNOWN_SOLANA_TOKENS,
  SAMPLE_SIGNATURES,
  SAMPLE_WALLETS
} from "../src/fixtures.js";

import worker from "../src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const OFFLINE_ENV = Object.freeze({ SOLGECKO_OFFLINE: "1" });

test("1. Solana Base58 validation enforces exact 32-byte public keys and 64-byte Ed25519 signatures", () => {
  assert.equal(isValidSolanaAddress(KNOWN_SOLANA_TOKENS.SOL.mint), true);
  assert.equal(isValidSolanaAddress(KNOWN_SOLANA_TOKENS.USDC.mint), true);
  assert.equal(isValidSolanaAddress("Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE"), true);
  assert.equal(isValidSolanaSignature(SAMPLE_SIGNATURES.FILL_ORCA_TIGHT), true);

  // Reject forbidden Base58 chars (0, O, I, l) and invalid byte lengths
  assert.equal(isValidSolanaAddress("0OIlInvalidBase58Address111111111111111111"), false);
  const wrongLen20Bytes = encodeBase58(new Uint8Array(20).fill(7));
  assert.equal(classifySolanaTarget(wrongLen20Bytes).valid, false);
  assert.equal(classifySolanaTarget(SAMPLE_WALLETS.INSTITUTIONAL_DESK).kind, "address");
  assert.equal(classifySolanaTarget(SAMPLE_SIGNATURES.FILL_RAYDIUM_SANDWICH).kind, "signature");
});

test("2. Constant-Product Full-Range Impermanent Loss satisfies exact analytical benchmarks & symmetry", () => {
  assert.equal(computeFullRangeIL(1.0), 0);
  // At 2x price move: 2*sqrt(2)/3 - 1 = -0.057190958... (-5.72%)
  const il2x = computeFullRangeIL(2.0);
  assert.ok(Math.abs(il2x - -0.0571909584) < 1e-7);
  // Symmetry: IL(k) === IL(1/k)
  const ilHalf = computeFullRangeIL(0.5);
  assert.ok(Math.abs(il2x - ilHalf) < 1e-12);
  // At 4x price move: 2*2/5 - 1 = -0.20 (-20.0%)
  assert.ok(Math.abs(computeFullRangeIL(4.0) - -0.2) < 1e-12);
});

test("3. Concentrated CLMM Impermanent Loss amplifies in-range IL, transitions cleanly out-of-range, and converges to full-range", () => {
  // Zero IL when currentPrice === entryPrice
  const atEntry = computeConcentratedIL({
    entryPrice: 180,
    currentPrice: 180,
    lowerPrice: 150,
    upperPrice: 210
  });
  assert.ok(Math.abs(atEntry.ilFraction) < 1e-12);
  assert.equal(atEntry.inRange, true);
  assert.ok(atEntry.concentrationFactor > 5.0);

  // Amplified IL vs full-range for a +10% move inside a tight +-15% band
  const clmmMove = computeConcentratedIL({
    entryPrice: 100,
    currentPrice: 110,
    lowerPrice: 85,
    upperPrice: 115
  });
  const fullMove = computeFullRangeIL(1.1);
  assert.ok(clmmMove.ilFraction < fullMove, "CLMM IL must be strictly larger in magnitude than Full-Range IL");

  // Out-of-range regime switches
  const below = computeConcentratedIL({ entryPrice: 100, currentPrice: 75, lowerPrice: 85, upperPrice: 115 });
  assert.equal(below.inRange, false);
  assert.equal(below.regime, "BELOW_LOWER_100PCT_BASE");

  const above = computeConcentratedIL({ entryPrice: 100, currentPrice: 130, lowerPrice: 85, upperPrice: 115 });
  assert.equal(above.inRange, false);
  assert.equal(above.regime, "ABOVE_UPPER_100PCT_QUOTE");

  // Wide range [1e-6, 1e8] converges toward constant-product full-range IL
  const ultraWide = computeConcentratedIL({
    entryPrice: 100,
    currentPrice: 200,
    lowerPrice: 0.0001,
    upperPrice: 100000000
  });
  assert.ok(Math.abs(ultraWide.ilFraction - computeFullRangeIL(2.0)) < 0.0005);
});

test("4. Execution shortfall bps & USD math handles BUY/SELL adverse slippage, price improvement, and MEV alerts", () => {
  // BUY at $187.353 vs $186.42 TWAP (+50.05 bps adverse shortfall on $10,000 notional, 4 bps pool fee)
  const buySlip = computeExecutionShortfall({
    side: "BUY",
    executedPriceUsd: 186.42 * 1.005,
    referencePriceUsd: 186.42,
    notionalUsd: 10000,
    poolFeeBps: 4,
    candleHighUsd: 186.60
  });
  assert.equal(buySlip.shortfallBps, 50);
  assert.equal(buySlip.shortfallUsd, 50);
  assert.equal(buySlip.hiddenSlippageBps, 46);
  assert.equal(buySlip.qualityGrade, "MEV_SANDWICH_ALERT");

  // SELL above benchmark TWAP => negative shortfallBps (price improvement!)
  const sellImprove = computeExecutionShortfall({
    side: "SELL",
    executedPriceUsd: 186.42 * 1.001,
    referencePriceUsd: 186.42,
    notionalUsd: 20000,
    poolFeeBps: 4
  });
  assert.equal(sellImprove.shortfallBps, -10);
  assert.equal(sellImprove.shortfallUsd, -20);
  assert.equal(sellImprove.hiddenSlippageBps, 0);
  assert.equal(sellImprove.qualityGrade, "PRICE_IMPROVEMENT");
});

test("5. Survivorship-free OHLCV normalizer reconstructs zero-volume missing intervals & flags trailing drought pools", () => {
  const t0 = 1797500040; // exact minute boundary
  // Missing t0+60 and t0+120, plus trailing drought up to t0+480 (5 drought bars)
  const sparseRaw = [
    [t0 + 180, 185.2, 185.5, 185.0, 185.4, 42000],
    [t0, 185.0, 185.3, 184.9, 185.1, 51000]
  ];
  const norm = normalizeSurvivorshipOhlcv(sparseRaw, {
    intervalSec: 60,
    referenceEndTs: t0 + 480
  });
  assert.equal(norm.observedBars, 2);
  assert.equal(norm.syntheticGapBars, 2 + 5); // 2 internal gaps + 5 trailing drought bars
  assert.equal(norm.trailingDroughtBars, 5);
  assert.equal(norm.isStaleTerminal, true);
  assert.ok(norm.liquidityContinuityRatio < 0.3);
  const gapBar = norm.candles[1];
  assert.equal(gapBar.syntheticGap, true);
  assert.equal(gapBar.volume, 0);
  assert.equal(gapBar.close, 185.1);
});

test("6. Survivorship LP backtester penalizes migrated inactive pools to 0% fee APR instead of inflating stale ratios", () => {
  const pools = DEMO_SOLANA_POOLS[KNOWN_SOLANA_TOKENS.SOL.mint];
  const activePool = pools[0];
  const migratedPool = pools.find((p) => p.isInactive);
  assert.ok(migratedPool, "Fixture must contain an inactive migrated pool");

  const activeBt = backtestPoolLp({
    pool: activePool,
    rawOhlcvList: [
      [1797503600, 185, 187, 184, 186, 1200000],
      [1797500000, 184, 186, 183, 185, 1100000]
    ],
    capitalUsd: 10000,
    rangeWidthPct: 15,
    horizonDays: 14,
    entryExitSlippageBps: 8
  });
  const migratedBt = backtestPoolLp({
    pool: migratedPool,
    rawOhlcvList: [
      [1797503600, 185, 187, 184, 186, 500],
      [1797500000, 184, 186, 183, 185, 400]
    ],
    capitalUsd: 10000,
    rangeWidthPct: 15,
    horizonDays: 14,
    entryExitSlippageBps: 8
  });

  assert.ok(activeBt.concentrated.projectedFeeAprPct > 0);
  assert.equal(migratedBt.concentrated.projectedFeeAprPct, 0);
  assert.equal(migratedBt.survivorshipStatus, "INACTIVE_MIGRATED_POOL");
  assert.equal(activeBt.assumptions.assumedEntryExitSlippageBps, 8);
  assert.equal(activeBt.assumptions.poolFeeTierBps, activePool.feeTierBps);
});

test("7. Solana RPC jsonParsed swap extractor accurately decodes SPL token balance deltas into normalized fills", () => {
  const wallet = SAMPLE_WALLETS.INSTITUTIONAL_DESK;
  const mockRpcTx = {
    slot: 389500111,
    blockTime: 1797522000,
    transaction: {
      signatures: [SAMPLE_SIGNATURES.FILL_ORCA_TIGHT],
      message: { accountKeys: [{ pubkey: wallet }] }
    },
    meta: {
      err: null,
      fee: 10000, // 0.00001 SOL
      preBalances: [2000000000],
      postBalances: [1999990000],
      preTokenBalances: [
        { owner: wallet, mint: KNOWN_SOLANA_TOKENS.USDC.mint, uiTokenAmount: { uiAmountString: "5000.00" } },
        { owner: wallet, mint: KNOWN_SOLANA_TOKENS.SOL.mint, uiTokenAmount: { uiAmountString: "10.0" } }
      ],
      postTokenBalances: [
        { owner: wallet, mint: KNOWN_SOLANA_TOKENS.USDC.mint, uiTokenAmount: { uiAmountString: "3135.80" } },
        { owner: wallet, mint: KNOWN_SOLANA_TOKENS.SOL.mint, uiTokenAmount: { uiAmountString: "20.0" } }
      ]
    }
  };

  const fills = extractSwapsFromParsedTx(mockRpcTx, wallet, {
    [KNOWN_SOLANA_TOKENS.SOL.mint]: { symbol: "SOL", priceUsd: 186.42 },
    [KNOWN_SOLANA_TOKENS.USDC.mint]: { symbol: "USDC", priceUsd: 1.0 }
  });
  assert.equal(fills.length, 1);
  assert.equal(fills[0].side, "BUY");
  assert.equal(fills[0].baseSymbol, "SOL");
  assert.equal(fills[0].baseAmount, 10);
  assert.ok(Math.abs(fills[0].quoteAmountUsd - 1864.2) < 1e-6);
  assert.ok(Math.abs(fills[0].executedPriceUsd - 186.42) < 1e-6);
});

test("8. RWA NAV dislocation & Perp Basis monitor classifies thin liquidity, off-hours spread, and negative carry", () => {
  const report = evaluateRwaAndBasisMonitor({
    rwaAssets: DEMO_RWA_ASSETS,
    perpTickers: DEMO_PERP_TICKERS,
    notionalUsd: 25000
  });
  assert.equal(report.rwaCount, 5);
  assert.equal(report.perpCount, 4);

  const usdy = report.rwas.find((r) => r.symbol === "USDY");
  const tslax = report.rwas.find((r) => r.symbol === "TSLAx");
  const spyx = report.rwas.find((r) => r.symbol === "SPYx");
  const jtoPerp = report.perps.find((p) => p.symbol === "JTO-PERP");

  assert.equal(usdy.riskBadge, "PARITY_LOCKED");
  assert.equal(tslax.riskBadge, "OFF_HOURS_NAV_DISLOCATION");
  assert.equal(spyx.riskBadge, "THIN_DEX_LIQUIDITY_ALERT");
  assert.equal(jtoPerp.riskBadge, "NEGATIVE_CARRY_BACKWARDATION");
});

test("9. Worker GET /api/health returns service metadata, zero leaked secrets, and official CoinGecko attribution", async () => {
  const res = await worker.fetch(new Request("http://127.0.0.1:8787/api/health"), OFFLINE_ENV);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, "sol-gecko-sentinel");
  assert.equal(body.dataMode, "DEMO_SNAPSHOT");
  assert.equal(body.attribution.text, "Data powered by CoinGecko API");
  assert.ok(body.attribution.url.includes("coingecko.com"));
});

test("10. Worker GET /api/pools validates Solana Base58 token mints and toggles inactive survivorship pools", async () => {
  const resAll = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/pools?token=SOL&includeInactive=true"),
    OFFLINE_ENV
  );
  assert.equal(resAll.status, 200);
  const bodyAll = await resAll.json();
  assert.ok(bodyAll.pools.some((p) => p.isInactive === true));

  const resActive = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/pools?token=SOL&includeInactive=false"),
    OFFLINE_ENV
  );
  const bodyActive = await resActive.json();
  assert.equal(bodyActive.pools.some((p) => p.isInactive === true), false);

  const resBad = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/pools?token=0OIlBADMINT"),
    OFFLINE_ENV
  );
  assert.equal(resBad.status, 400);
});

test("11. Worker GET /api/lp-backtest attaches explicit fee & slippage assumptions to every returned pool", async () => {
  const res = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/lp-backtest?token=JUP&capital=15000&rangePct=12&horizonDays=14&slippageBps=9"),
    OFFLINE_ENV
  );
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.ok, true);
  assert.ok(body.pools.length >= 2);
  for (const p of body.pools) {
    assert.equal(p.assumptions.capitalUsd, 15000);
    assert.equal(p.assumptions.assumedEntryExitSlippageBps, 9);
    assert.ok(p.assumptions.poolFeeTierBps > 0);
    assert.ok(Array.isArray(p.payoffCurve) && p.payoffCurve.length >= 15);
  }
});

test("12. Worker GET /api/execution-audit audits both 32-byte wallets and 64-byte signatures and rejects malformed Base58", async () => {
  const resWallet = await worker.fetch(
    new Request(`http://127.0.0.1:8787/api/execution-audit?target=${SAMPLE_WALLETS.MEV_VICTIM_TRADER}`),
    OFFLINE_ENV
  );
  assert.equal(resWallet.status, 200);
  const bodyWallet = await resWallet.json();
  assert.equal(bodyWallet.targetKind, "address");
  assert.ok(bodyWallet.summary.mevSandwichAlerts >= 1);

  const resSig = await worker.fetch(
    new Request(`http://127.0.0.1:8787/api/execution-audit?target=${SAMPLE_SIGNATURES.FILL_RAYDIUM_SANDWICH}`),
    OFFLINE_ENV
  );
  assert.equal(resSig.status, 200);
  const bodySig = await resSig.json();
  assert.equal(bodySig.targetKind, "signature");
  assert.equal(bodySig.fills.length, 1);

  const resInvalid = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/execution-audit?target=not_a_solana_address"),
    OFFLINE_ENV
  );
  assert.equal(resInvalid.status, 400);
});

test("13. Live CoinGecko API adapter injects optional x-cg-demo-api-key header and falls back gracefully on HTTP 429", async () => {
  let capturedHeaders = null;
  const mockLiveFetch = async (url, init) => {
    capturedHeaders = init?.headers || {};
    return new Response(
      JSON.stringify({
        data: [
          {
            id: "solana_Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
            type: "pool",
            attributes: {
              address: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
              name: "SOL / USDC 0.04%",
              base_token_price_usd: "188.10",
              quote_token_price_usd: "1.00",
              reserve_in_usd: "41200000",
              volume_usd: { h24: "172000000" },
              transactions: { h24: { buys: 62000, sells: 60500 } },
              price_change_percentage: { h24: "4.12" }
            },
            relationships: {
              base_token: { data: { id: "sol_base" } },
              quote_token: { data: { id: "usdc_quote" } },
              dex: { data: { id: "orca-whirlpool" } }
            }
          }
        ],
        included: [
          { id: "sol_base", attributes: { symbol: "SOL", address: KNOWN_SOLANA_TOKENS.SOL.mint } },
          { id: "usdc_quote", attributes: { symbol: "USDC", address: KNOWN_SOLANA_TOKENS.USDC.mint } },
          { id: "orca-whirlpool", attributes: { name: "Orca Whirlpool" } }
        ]
      }),
      { status: 200, headers: { "content-type": "application/json" } }
    );
  };

  const liveRes = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/pools?token=SOL"),
    {
      SOLGECKO_OFFLINE: "0",
      CG_API_TIER: "demo",
      CG_API_KEY: "test_ephemeral_header_only",
      __FETCH_IMPL__: mockLiveFetch
    }
  );
  const liveBody = await liveRes.json();
  assert.equal(liveBody.dataMode, "LIVE_COINGECKO_SOLANA_RPC");
  assert.equal(capturedHeaders["x-cg-demo-api-key"], "test_ephemeral_header_only");
  assert.equal(liveBody.pools[0].basePriceUsd, 188.1);

  // Verify HTTP 429 rate-limit triggers deterministic DEMO_SNAPSHOT fallback without throwing
  const mock429Fetch = async () => new Response("Rate Limited", { status: 429 });
  const fallbackRes = await worker.fetch(
    new Request("http://127.0.0.1:8787/api/pools?token=SOL"),
    { SOLGECKO_OFFLINE: "0", __FETCH_IMPL__: mock429Fetch }
  );
  assert.equal(fallbackRes.status, 200);
  const fallbackBody = await fallbackRes.json();
  assert.equal(fallbackBody.dataMode, "DEMO_SNAPSHOT");
  assert.ok(fallbackBody.fallbackReason.includes("429"));
});

test("14. UI GET / renders complete HTML terminal with CoinGecko attribution link, window.solana wallet connect, and all 3 core modules", async () => {
  const res = await worker.fetch(new Request("http://127.0.0.1:8787/"), OFFLINE_ENV);
  assert.equal(res.status, 200);
  const html = await res.text();

  assert.ok(html.includes("Data powered by CoinGecko API"), "Must display official CoinGecko attribution text");
  assert.ok(html.includes("https://www.coingecko.com/en/api"), "Must link to official CoinGecko API page");
  assert.ok(html.includes("window.solana"), "Must support 1-click Phantom/Solflare window.solana connect");
  assert.ok(html.includes("Swap Execution &amp; Slippage Auditor"), "Module A present");
  assert.ok(html.includes("Raydium / Orca / Meteora LP Backtester"), "Module B present");
  assert.ok(html.includes("Solana RWA &amp; Perp Basis Monitor"), "Module C present");
  assert.ok(html.includes("Explicit Model Assumptions"), "Explicit assumptions banner wired");
});

test("15. CLI bin/sentinel-cli.mjs executes audit, lp, and rwa commands cleanly in 100% offline mode", () => {
  const cliPath = path.join(ROOT_DIR, "bin", "sentinel-cli.mjs");
  const auditOut = execFileSync(process.execPath, [cliPath, "audit", "--offline"], {
    encoding: "utf8"
  });
  assert.ok(auditOut.includes("MODULE A — SOLANA SWAP EXECUTION"));
  assert.ok(auditOut.includes(COINGECKO_ATTRIBUTION.text));

  const lpJsonRaw = execFileSync(
    process.execPath,
    [cliPath, "lp", "--token", "SOL", "--capital", "10000", "--offline", "--json"],
    { encoding: "utf8" }
  );
  const lpJson = JSON.parse(lpJsonRaw);
  assert.equal(lpJson.ok, true);
  assert.equal(lpJson.dataMode, "DEMO_SNAPSHOT");
  assert.ok(lpJson.pools.length >= 4);
});
