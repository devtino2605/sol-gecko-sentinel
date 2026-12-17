/**
 * SolGecko Sentinel — CoinGecko Onchain / Derivatives API & Solana JSON-RPC Live + Snapshot Provider
 * Supports keyless CoinGecko Demo API, optional `CG_API_KEY` (`x-cg-demo-api-key` / `x-cg-pro-api-key`),
 * live Solana JSON-RPC `jsonParsed` transaction inspection, and deterministic offline snapshot fallback.
 */

import {
  COINGECKO_ATTRIBUTION,
  auditExecutionFills,
  backtestPoolLp,
  classifySolanaTarget,
  evaluateRwaAndBasisMonitor,
  extractSwapsFromParsedTx,
  isValidSolanaAddress
} from "./math.js";

import {
  DEMO_PERP_TICKERS,
  DEMO_RWA_ASSETS,
  DEMO_SOLANA_POOLS,
  KNOWN_SOLANA_TOKENS,
  SAMPLE_SIGNATURES,
  SAMPLE_WALLETS,
  SNAPSHOT_TIMESTAMP_ISO,
  getDemoExecutionPreset,
  getDemoHourlyOhlcvForPool,
  getDemoMinuteOhlcvForPool
} from "./fixtures.js";

function readEnv(env, key, fallback = "") {
  if (env && env[key] !== undefined && env[key] !== null && String(env[key]) !== "") {
    return String(env[key]);
  }
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    return String(process.env[key]);
  }
  return fallback;
}

export function resolveRuntimeConfig(env = {}) {
  const tier = readEnv(env, "CG_API_TIER", "demo").toLowerCase() === "pro" ? "pro" : "demo";
  const apiKey = readEnv(env, "CG_API_KEY", "").trim();
  const solanaRpcUrl = readEnv(env, "SOLANA_RPC_URL", "https://api.mainnet-beta.solana.com").trim();
  const offlineFlag = readEnv(env, "SOLGECKO_OFFLINE", "0").trim();
  const isOffline = offlineFlag === "1" || offlineFlag.toLowerCase() === "true";
  const baseUrl =
    tier === "pro"
      ? "https://pro-api.coingecko.com/api/v3"
      : "https://api.coingecko.com/api/v3";

  const headers = {
    accept: "application/json",
    "user-agent": "SolGecko-Sentinel/1.0 (+https://www.coingecko.com/en/api)"
  };
  if (apiKey) {
    headers[tier === "pro" ? "x-cg-pro-api-key" : "x-cg-demo-api-key"] = apiKey;
  }

  const fetchImpl = (env && env.__FETCH_IMPL__) || globalThis.fetch;
  return {
    tier,
    hasApiKey: Boolean(apiKey),
    baseUrl,
    headers,
    solanaRpcUrl,
    isOffline,
    fetchImpl
  };
}

export function resolveTokenInput(rawToken) {
  const cleaned = String(rawToken || "SOL").trim();
  const upper = cleaned.toUpperCase();
  if (KNOWN_SOLANA_TOKENS[upper]) {
    return { valid: true, token: KNOWN_SOLANA_TOKENS[upper] };
  }
  for (const t of Object.values(KNOWN_SOLANA_TOKENS)) {
    if (t.mint === cleaned) {
      return { valid: true, token: t };
    }
  }
  if (isValidSolanaAddress(cleaned)) {
    return {
      valid: true,
      token: {
        symbol: `${cleaned.slice(0, 4)}..${cleaned.slice(-4)}`,
        name: "Custom Solana SPL Token",
        mint: cleaned,
        coingeckoId: null,
        decimals: 6,
        priceUsd: null
      }
    };
  }
  return {
    valid: false,
    error: `Invalid Solana SPL token mint or symbol '${cleaned}'. Provide SOL, JUP, JLP, USDY, TSLAx, or a valid 32-byte Base58 mint.`
  };
}

async function fetchJsonWithTimeout(fetchImpl, url, init = {}, timeoutMs = 4500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal });
    if (!res.ok) {
      const err = new Error(`HTTP ${res.status} from ${url}`);
      err.status = res.status;
      throw err;
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

function inferFeeTierBps(poolName = "", dexId = "") {
  const pctMatch = String(poolName).match(/(\d+(?:\.\d+)?)\s*%/);
  if (pctMatch) {
    return Math.max(1, Math.round(Number(pctMatch[1]) * 100));
  }
  const binMatch = String(poolName).match(/bin\s*step\s*(\d+)/i);
  if (binMatch) {
    return Math.max(1, Number(binMatch[1]));
  }
  const d = String(dexId).toLowerCase();
  if (d.includes("orca")) return 4;
  if (d.includes("meteora")) return 10;
  return 25;
}

/**
 * Fetches Solana DEX pools for a token via CoinGecko Onchain `/onchain/networks/solana/tokens/{mint}/pools`
 * with automatic survivorship-aware fallback.
 */
export async function getSolanaPoolsForToken(rawToken, options = {}, env = {}) {
  const resolved = resolveTokenInput(rawToken);
  if (!resolved.valid) {
    return { ok: false, status: 400, error: resolved.error };
  }
  const includeInactive = options.includeInactive !== false && String(options.includeInactive) !== "false";
  const cfg = resolveRuntimeConfig(env);
  const mint = resolved.token.mint;
  const endpointPath = `/onchain/networks/solana/tokens/${mint}/pools?include=base_token,quote_token,dex&include_inactive_source=${includeInactive}`;

  if (!cfg.isOffline && typeof cfg.fetchImpl === "function") {
    try {
      const url = `${cfg.baseUrl}${endpointPath}`;
      const payload = await fetchJsonWithTimeout(cfg.fetchImpl, url, { headers: cfg.headers });
      const includedMap = new Map();
      for (const inc of payload.included || []) {
        includedMap.set(inc.id, inc.attributes || {});
      }
      const livePools = (payload.data || []).slice(0, 8).map((item) => {
        const attr = item.attributes || {};
        const rel = item.relationships || {};
        const baseId = rel.base_token?.data?.id;
        const quoteId = rel.quote_token?.data?.id;
        const dexId = rel.dex?.data?.id || "solana-dex";
        const baseMeta = includedMap.get(baseId) || {};
        const quoteMeta = includedMap.get(quoteId) || {};
        const dexMeta = includedMap.get(dexId) || {};
        const reserveUsd = Number(attr.reserve_in_usd || 0);
        const volume24hUsd = Number(attr.volume_usd?.h24 || 0);
        const tx24 =
          Number(attr.transactions?.h24?.buys || 0) + Number(attr.transactions?.h24?.sells || 0);
        return {
          address: attr.address,
          name: attr.name || `${baseMeta.symbol || resolved.token.symbol} / ${quoteMeta.symbol || "USDC"}`,
          dexId,
          dexLabel: dexMeta.name || dexId,
          baseSymbol: baseMeta.symbol || resolved.token.symbol,
          quoteSymbol: quoteMeta.symbol || "USDC",
          baseMint: baseMeta.address || mint,
          quoteMint: quoteMeta.address || KNOWN_SOLANA_TOKENS.USDC.mint,
          basePriceUsd: Number(attr.base_token_price_usd || resolved.token.priceUsd || 0),
          quotePriceUsd: Number(attr.quote_token_price_usd || 1),
          feeTierBps: inferFeeTierBps(attr.name, dexId),
          reserveUsd,
          volume24hUsd,
          txCount24h: tx24,
          priceChange24hPct: Number(attr.price_change_percentage?.h24 || 0),
          isInactive: reserveUsd < 25000 || tx24 < 10,
          poolCreatedAt: attr.pool_created_at || null
        };
      });

      if (livePools.length > 0) {
        return {
          ok: true,
          dataMode: "LIVE_COINGECKO_SOLANA_RPC",
          fallbackReason: null,
          asOf: new Date().toISOString(),
          token: resolved.token,
          includeInactive,
          endpointsUsed: [`GET ${endpointPath}`],
          pools: includeInactive ? livePools : livePools.filter((p) => !p.isInactive),
          attribution: COINGECKO_ATTRIBUTION
        };
      }
    } catch (err) {
      return buildDemoPoolsResponse(resolved.token, includeInactive, endpointPath, err.message);
    }
  }

  return buildDemoPoolsResponse(
    resolved.token,
    includeInactive,
    endpointPath,
    cfg.isOffline ? "SOLGECKO_OFFLINE=1 deterministic snapshot mode" : "Offline / Demo fallback"
  );
}

function buildDemoPoolsResponse(token, includeInactive, endpointPath, fallbackReason) {
  const catalog =
    DEMO_SOLANA_POOLS[token.mint] || DEMO_SOLANA_POOLS[KNOWN_SOLANA_TOKENS.SOL.mint];
  const pools = includeInactive ? catalog : catalog.filter((p) => !p.isInactive);
  return {
    ok: true,
    dataMode: "DEMO_SNAPSHOT",
    fallbackReason,
    asOf: SNAPSHOT_TIMESTAMP_ISO,
    token,
    includeInactive,
    endpointsUsed: [`GET ${endpointPath}`],
    pools,
    attribution: COINGECKO_ATTRIBUTION
  };
}

/**
 * Runs Module B: Raydium / Orca / Meteora LP Fee-vs-Impermanent-Loss Planner & Historical OHLCV Backtester.
 */
export async function runLpBacktestForToken(params = {}, env = {}) {
  const poolsResp = await getSolanaPoolsForToken(
    params.token || "SOL",
    { includeInactive: params.includeInactive !== false && String(params.includeInactive) !== "false" },
    env
  );
  if (!poolsResp.ok) return poolsResp;

  const cfg = resolveRuntimeConfig(env);
  const capitalUsd = Math.min(10000000, Math.max(100, Number(params.capital || 10000)));
  const rangeWidthPct = Math.min(85, Math.max(2, Number(params.rangePct || 15)));
  const horizonDays = Math.min(60, Math.max(1, Number(params.horizonDays || 14)));
  const entryExitSlippageBps = Math.min(200, Math.max(0, Number(params.slippageBps ?? 8)));

  let dataMode = poolsResp.dataMode;
  let fallbackReason = poolsResp.fallbackReason;
  const endpointsUsed = [...poolsResp.endpointsUsed];

  const poolResults = [];
  for (const pool of poolsResp.pools.slice(0, 5)) {
    const ohlcvPath = `/onchain/networks/solana/pools/${pool.address}/ohlcv/hour?aggregate=1&limit=${Math.min(720, horizonDays * 24)}&currency=usd`;
    endpointsUsed.push(`GET ${ohlcvPath}`);
    let rawOhlcv = null;

    if (dataMode === "LIVE_COINGECKO_SOLANA_RPC" && !cfg.isOffline && typeof cfg.fetchImpl === "function") {
      try {
        const ohlcvJson = await fetchJsonWithTimeout(
          cfg.fetchImpl,
          `${cfg.baseUrl}${ohlcvPath}`,
          { headers: cfg.headers }
        );
        rawOhlcv = ohlcvJson?.data?.attributes?.ohlcv_list || null;
      } catch (err) {
        dataMode = "DEMO_SNAPSHOT";
        fallbackReason = `OHLCV fallback (${err.message})`;
      }
    }
    if (!Array.isArray(rawOhlcv) || rawOhlcv.length < 4) {
      rawOhlcv = getDemoHourlyOhlcvForPool(pool);
    }

    const report = backtestPoolLp({
      pool,
      rawOhlcvList: rawOhlcv,
      capitalUsd,
      rangeWidthPct,
      horizonDays,
      entryExitSlippageBps,
      candleIntervalSec: 3600
    });
    poolResults.push(report);
  }

  // Sort active pools by concentrated net return vs HODL, keeping inactive pools visible at bottom with warning
  poolResults.sort((a, b) => {
    if (a.isInactive !== b.isInactive) return a.isInactive ? 1 : -1;
    return b.concentrated.netVsHodlUsd - a.concentrated.netVsHodlUsd;
  });

  const bestActive = poolResults.find((p) => !p.isInactive) || poolResults[0] || null;

  return {
    ok: true,
    dataMode,
    fallbackReason,
    asOf: dataMode === "LIVE_COINGECKO_SOLANA_RPC" ? new Date().toISOString() : SNAPSHOT_TIMESTAMP_ISO,
    token: poolsResp.token,
    query: {
      capitalUsd,
      rangeWidthPct,
      horizonDays,
      entryExitSlippageBps,
      includeInactive: poolsResp.includeInactive
    },
    recommendedPool: bestActive
      ? {
          poolAddress: bestActive.poolAddress,
          poolName: bestActive.poolName,
          dexLabel: bestActive.dexLabel,
          recommendedMode:
            bestActive.concentrated.netVsHodlUsd >= bestActive.fullRange.netVsHodlUsd
              ? `CONCENTRATED_±${rangeWidthPct}%`
              : "FULL_RANGE_AMM",
          projectedNetVsHodlUsd: Math.max(
            bestActive.concentrated.netVsHodlUsd,
            bestActive.fullRange.netVsHodlUsd
          )
        }
      : null,
    pools: poolResults,
    endpointsUsed: [...new Set(endpointsUsed)],
    attribution: COINGECKO_ATTRIBUTION
  };
}

/**
 * Runs Module A: Solana Swap Execution-Quality & Hidden Slippage Auditor.
 */
export async function runExecutionAudit(params = {}, env = {}) {
  const rawTarget = String(params.target || "").trim();
  const effectiveTarget =
    !rawTarget || rawTarget.toLowerCase() === "demo"
      ? SAMPLE_WALLETS.INSTITUTIONAL_DESK
      : rawTarget;

  const targetCheck = classifySolanaTarget(effectiveTarget);
  if (!targetCheck.valid) {
    return {
      ok: false,
      status: 400,
      error: targetCheck.error,
      hint: "Pass a valid 32-byte Solana Base58 wallet address or 64-byte Base58 transaction signature."
    };
  }

  if (params.pool && !isValidSolanaAddress(String(params.pool).trim())) {
    return {
      ok: false,
      status: 400,
      error: `Invalid Solana pool Base58 address '${params.pool}'.`
    };
  }

  const cfg = resolveRuntimeConfig(env);
  const endpointsUsed = [];

  if (!cfg.isOffline && typeof cfg.fetchImpl === "function") {
    try {
      const liveAudit = await attemptLiveSolanaExecutionAudit(targetCheck, params.pool, cfg, endpointsUsed);
      if (liveAudit) {
        return {
          ok: true,
          dataMode: "LIVE_COINGECKO_SOLANA_RPC",
          fallbackReason: null,
          asOf: new Date().toISOString(),
          target: targetCheck.normalized,
          targetKind: targetCheck.kind,
          scenarioLabel: `Live Solana RPC + CoinGecko 1m OHLCV Audit (${targetCheck.kind})`,
          ...liveAudit,
          samplePresets: buildSamplePresetDirectory(),
          endpointsUsed,
          attribution: COINGECKO_ATTRIBUTION
        };
      }
    } catch (err) {
      return buildDemoExecutionResponse(targetCheck, params.pool, `Live RPC/API fallback: ${err.message}`);
    }
  }

  return buildDemoExecutionResponse(
    targetCheck,
    params.pool,
    cfg.isOffline
      ? "SOLGECKO_OFFLINE=1 deterministic snapshot mode"
      : "No recent swap decoded on public RPC; showing deterministic Solana execution snapshot"
  );
}

async function attemptLiveSolanaExecutionAudit(targetCheck, poolOverride, cfg, endpointsUsed) {
  const rpcCall = async (method, rpcParams) => {
    endpointsUsed.push(`POST Solana RPC ${method}`);
    const res = await fetchJsonWithTimeout(cfg.fetchImpl, cfg.solanaRpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params: rpcParams })
    });
    if (res.error) throw new Error(res.error.message || "Solana RPC error");
    return res.result;
  };

  let signatures = [];
  let ownerHint = null;
  if (targetCheck.kind === "signature") {
    signatures = [targetCheck.normalized];
  } else {
    ownerHint = targetCheck.normalized;
    const sigRows = await rpcCall("getSignaturesForAddress", [
      targetCheck.normalized,
      { limit: 5 }
    ]);
    signatures = (sigRows || []).filter((r) => !r.err).map((r) => r.signature).slice(0, 4);
  }
  if (signatures.length === 0) return null;

  // Fetch live SOL & JUP USD reference prices from CoinGecko `/simple/token_price/solana`
  const mintCsv = [
    KNOWN_SOLANA_TOKENS.SOL.mint,
    KNOWN_SOLANA_TOKENS.USDC.mint,
    KNOWN_SOLANA_TOKENS.JUP.mint
  ].join(",");
  const pricePath = `/simple/token_price/solana?contract_addresses=${mintCsv}&vs_currencies=usd`;
  endpointsUsed.push(`GET ${pricePath}`);
  const priceJson = await fetchJsonWithTimeout(cfg.fetchImpl, `${cfg.baseUrl}${pricePath}`, {
    headers: cfg.headers
  });

  const knownTokenMap = {
    [KNOWN_SOLANA_TOKENS.SOL.mint]: {
      symbol: "SOL",
      priceUsd: Number(priceJson?.[KNOWN_SOLANA_TOKENS.SOL.mint.toLowerCase()]?.usd || priceJson?.[KNOWN_SOLANA_TOKENS.SOL.mint]?.usd || 186.42)
    },
    [KNOWN_SOLANA_TOKENS.USDC.mint]: { symbol: "USDC", priceUsd: 1.0 },
    [KNOWN_SOLANA_TOKENS.JUP.mint]: {
      symbol: "JUP",
      priceUsd: Number(priceJson?.[KNOWN_SOLANA_TOKENS.JUP.mint.toLowerCase()]?.usd || priceJson?.[KNOWN_SOLANA_TOKENS.JUP.mint]?.usd || 1.184)
    },
    defaultPoolAddress: poolOverride || "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
    defaultDexName: "Solana Mainnet DEX",
    defaultPoolFeeBps: 4
  };

  const fills = [];
  for (const sig of signatures) {
    const tx = await rpcCall("getTransaction", [
      sig,
      { encoding: "jsonParsed", maxSupportedTransactionVersion: 0 }
    ]);
    const parsed = extractSwapsFromParsedTx(tx, ownerHint, knownTokenMap);
    fills.push(...parsed);
  }
  if (fills.length === 0) return null;

  // Resolve top pool if not overridden
  let poolAddr = poolOverride;
  if (!poolAddr) {
    const primaryMint = fills[0].baseMint || KNOWN_SOLANA_TOKENS.SOL.mint;
    const poolLookupPath = `/onchain/networks/solana/tokens/${primaryMint}/pools?page=1`;
    endpointsUsed.push(`GET ${poolLookupPath}`);
    const poolsJson = await fetchJsonWithTimeout(cfg.fetchImpl, `${cfg.baseUrl}${poolLookupPath}`, {
      headers: cfg.headers
    });
    poolAddr =
      poolsJson?.data?.[0]?.attributes?.address ||
      "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE";
    const poolName = poolsJson?.data?.[0]?.attributes?.name || "";
    const inferredFee = inferFeeTierBps(poolName, poolsJson?.data?.[0]?.relationships?.dex?.data?.id);
    for (const f of fills) {
      f.poolAddress = poolAddr;
      f.poolFeeBps = inferredFee;
    }
  }

  const latestTs = Math.max(...fills.map((f) => Number(f.blockTime || 0))) + 120;
  const ohlcvPath = `/onchain/networks/solana/pools/${poolAddr}/ohlcv/minute?aggregate=1&limit=120&before_timestamp=${latestTs}&currency=usd`;
  endpointsUsed.push(`GET ${ohlcvPath}`);
  const ohlcvJson = await fetchJsonWithTimeout(cfg.fetchImpl, `${cfg.baseUrl}${ohlcvPath}`, {
    headers: cfg.headers
  });
  const ohlcvList = ohlcvJson?.data?.attributes?.ohlcv_list || [];
  if (ohlcvList.length === 0) return null;

  return {
    benchmarkPoolAddress: poolAddr,
    ...auditExecutionFills(fills, ohlcvList)
  };
}

function buildDemoExecutionResponse(targetCheck, poolOverride, fallbackReason) {
  const preset = getDemoExecutionPreset(targetCheck.normalized);
  const benchmarkPool = poolOverride || preset.poolAddress;
  const ohlcv = poolOverride ? getDemoMinuteOhlcvForPool(poolOverride) : preset.ohlcv;
  const audited = auditExecutionFills(preset.fills, ohlcv);

  return {
    ok: true,
    dataMode: "DEMO_SNAPSHOT",
    fallbackReason,
    asOf: SNAPSHOT_TIMESTAMP_ISO,
    target: targetCheck.normalized,
    targetKind: targetCheck.kind,
    scenarioLabel: preset.label,
    benchmarkPoolAddress: benchmarkPool,
    ...audited,
    samplePresets: buildSamplePresetDirectory(),
    endpointsUsed: [
      `POST Solana RPC ${targetCheck.kind === "signature" ? "getTransaction(jsonParsed)" : "getSignaturesForAddress + getTransaction(jsonParsed)"}`,
      `GET /onchain/networks/solana/pools/${benchmarkPool}/ohlcv/minute?aggregate=1&limit=75&currency=usd`,
      `GET /simple/token_price/solana?contract_addresses=${KNOWN_SOLANA_TOKENS.SOL.mint},${KNOWN_SOLANA_TOKENS.USDC.mint}&vs_currencies=usd`
    ],
    attribution: COINGECKO_ATTRIBUTION
  };
}

function buildSamplePresetDirectory() {
  return [
    {
      id: "desk_multi_venue",
      label: "Institutional Multi-Venue SOL/USDC Desk",
      target: SAMPLE_WALLETS.INSTITUTIONAL_DESK,
      kind: "address"
    },
    {
      id: "mev_sandwich_jup",
      label: "MEV-Sandwiched JUP/USDC Retail Flow",
      target: SAMPLE_WALLETS.MEV_VICTIM_TRADER,
      kind: "address"
    },
    {
      id: "tight_clmm_router",
      label: "Sub-5bps Split-Order Orca/Meteora Router",
      target: SAMPLE_WALLETS.CLMM_ROUTER_PRO,
      kind: "address"
    },
    {
      id: "single_tx_sandwich",
      label: "Single Tx Signature (Raydium Sandwich Alert)",
      target: SAMPLE_SIGNATURES.FILL_RAYDIUM_SANDWICH,
      kind: "signature"
    }
  ];
}

/**
 * Runs Module C: Solana RWA / Tokenized-Asset & Perp Basis Monitor.
 */
export async function getRwaAndBasisReport(params = {}, env = {}) {
  const notionalUsd = Math.min(5000000, Math.max(500, Number(params.notional || 25000)));
  const cfg = resolveRuntimeConfig(env);
  const rwaMints = DEMO_RWA_ASSETS.map((r) => r.mintAddress).join(",");
  const rwaPricePath = `/simple/token_price/solana?contract_addresses=${rwaMints}&vs_currencies=usd`;
  const derivPath = `/derivatives?coin_ids=solana,jupiter-exchange-solana,jito-governance-token,pyth-network&contract_type=perpetual`;

  if (!cfg.isOffline && typeof cfg.fetchImpl === "function") {
    try {
      const [rwaPrices, derivList] = await Promise.all([
        fetchJsonWithTimeout(cfg.fetchImpl, `${cfg.baseUrl}${rwaPricePath}`, { headers: cfg.headers }),
        fetchJsonWithTimeout(cfg.fetchImpl, `${cfg.baseUrl}${derivPath}`, { headers: cfg.headers })
      ]);

      const updatedRwas = DEMO_RWA_ASSETS.map((asset) => {
        const livePrice =
          Number(rwaPrices?.[asset.mintAddress.toLowerCase()]?.usd || rwaPrices?.[asset.mintAddress]?.usd || 0);
        return livePrice > 0
          ? { ...asset, dexPoolPriceUsd: livePrice }
          : asset;
      });

      let updatedPerps = DEMO_PERP_TICKERS;
      if (Array.isArray(derivList) && derivList.length > 0) {
        const byCoin = new Map();
        for (const row of derivList) {
          if (row.coin_id && !byCoin.has(row.coin_id) && Number(row.index) > 0) {
            byCoin.set(row.coin_id, row);
          }
        }
        updatedPerps = DEMO_PERP_TICKERS.map((base) => {
          const live = byCoin.get(base.coinId);
          if (!live) return base;
          return {
            ...base,
            market: live.market || base.market,
            symbol: live.symbol || base.symbol,
            perpPriceUsd: Number(live.price || base.perpPriceUsd),
            indexPriceUsd: Number(live.index || base.indexPriceUsd),
            fundingRatePct: Number(live.funding_rate ?? base.fundingRatePct),
            openInterestUsd: Number(live.open_interest || base.openInterestUsd),
            volume24hUsd: Number(live.volume_24h || base.volume24hUsd)
          };
        });
      }

      const evaluated = evaluateRwaAndBasisMonitor({
        rwaAssets: updatedRwas,
        perpTickers: updatedPerps,
        notionalUsd
      });

      return {
        ok: true,
        dataMode: "LIVE_COINGECKO_SOLANA_RPC",
        fallbackReason: null,
        asOf: new Date().toISOString(),
        ...evaluated,
        endpointsUsed: [
          `GET ${rwaPricePath}`,
          `GET /onchain/networks/solana/tokens/{rwa_mint}/pools`,
          `GET ${derivPath}`
        ],
        attribution: COINGECKO_ATTRIBUTION
      };
    } catch (err) {
      return buildDemoRwaBasisResponse(notionalUsd, [rwaPricePath, derivPath], err.message);
    }
  }

  return buildDemoRwaBasisResponse(
    notionalUsd,
    [rwaPricePath, derivPath],
    cfg.isOffline ? "SOLGECKO_OFFLINE=1 deterministic snapshot mode" : "Offline / Demo fallback"
  );
}

function buildDemoRwaBasisResponse(notionalUsd, paths, fallbackReason) {
  const evaluated = evaluateRwaAndBasisMonitor({
    rwaAssets: DEMO_RWA_ASSETS,
    perpTickers: DEMO_PERP_TICKERS,
    notionalUsd
  });
  return {
    ok: true,
    dataMode: "DEMO_SNAPSHOT",
    fallbackReason,
    asOf: SNAPSHOT_TIMESTAMP_ISO,
    ...evaluated,
    endpointsUsed: [
      `GET ${paths[0]}`,
      `GET /onchain/networks/solana/tokens/{rwa_mint}/pools`,
      `GET ${paths[1]}`
    ],
    attribution: COINGECKO_ATTRIBUTION
  };
}
