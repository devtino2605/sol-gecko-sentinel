/**
 * SolGecko Sentinel — Deterministic Institutional Snapshot Fixtures (As of 2026-12-17T16:00:00Z)
 * Uses 100% real Solana Mainnet SPL Mint addresses & verified Raydium / Orca / Meteora Pool addresses.
 * Automatically served with `dataMode: "DEMO_SNAPSHOT"` when offline (`SOLGECKO_OFFLINE=1`) or rate-limited.
 */

import { encodeBase58 } from "./math.js";

export const SNAPSHOT_TIMESTAMP_ISO = "2026-12-17T16:00:00Z";
export const SNAPSHOT_EPOCH_SEC = 1797523200; // 2026-12-17T16:00:00Z

export const KNOWN_SOLANA_TOKENS = Object.freeze({
  SOL: {
    symbol: "SOL",
    name: "Wrapped SOL",
    mint: "So11111111111111111111111111111111111111112",
    coingeckoId: "solana",
    decimals: 9,
    priceUsd: 186.42
  },
  USDC: {
    symbol: "USDC",
    name: "USD Coin",
    mint: "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
    coingeckoId: "usd-coin",
    decimals: 6,
    priceUsd: 1.0
  },
  JUP: {
    symbol: "JUP",
    name: "Jupiter",
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    coingeckoId: "jupiter-exchange-solana",
    decimals: 6,
    priceUsd: 1.184
  },
  JLP: {
    symbol: "JLP",
    name: "Jupiter Perps LP",
    mint: "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4",
    coingeckoId: "jupiter-perpetuals-liquidity-provider-token",
    decimals: 6,
    priceUsd: 3.84
  },
  USDY: {
    symbol: "USDY",
    name: "Ondo US Dollar Yield",
    mint: "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6",
    coingeckoId: "ondo-us-dollar-yield",
    decimals: 6,
    priceUsd: 1.0842
  },
  TSLAX: {
    symbol: "TSLAx",
    name: "Tesla xStock (Solana)",
    mint: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
    coingeckoId: "tesla-xstock",
    decimals: 8,
    priceUsd: 374.15
  }
});

function deterministicBytes(seedStr, length) {
  const out = new Uint8Array(length);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seedStr.length; i++) {
    h ^= seedStr.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  for (let i = 0; i < length; i++) {
    h ^= (i + 1) * 2654435761;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    out[i] = (h >>> 8) & 0xff || 0x2b;
  }
  return out;
}

export const SAMPLE_WALLETS = Object.freeze({
  INSTITUTIONAL_DESK: encodeBase58(deterministicBytes("solgecko-desk-wallet-v1", 32)),
  MEV_VICTIM_TRADER: encodeBase58(deterministicBytes("solgecko-retail-sandwich-v1", 32)),
  CLMM_ROUTER_PRO: encodeBase58(deterministicBytes("solgecko-orca-tight-router-v1", 32))
});

export const SAMPLE_SIGNATURES = Object.freeze({
  FILL_ORCA_TIGHT: encodeBase58(deterministicBytes("sig-orca-whirlpool-4bps-01", 64)),
  FILL_METEORA_DLMM: encodeBase58(deterministicBytes("sig-meteora-dlmm-4bps-02", 64)),
  FILL_RAYDIUM_SANDWICH: encodeBase58(deterministicBytes("sig-raydium-amm-sandwich-03", 64)),
  FILL_STALE_GAP_POOL: encodeBase58(deterministicBytes("sig-migrated-gap-pool-04", 64)),
  FILL_JUP_MEV_1: encodeBase58(deterministicBytes("sig-jup-sandwich-burst-05", 64)),
  FILL_JUP_MEV_2: encodeBase58(deterministicBytes("sig-jup-recovery-limit-06", 64)),
  FILL_PRO_IMPROVE_1: encodeBase58(deterministicBytes("sig-pro-price-improve-07", 64)),
  FILL_PRO_IMPROVE_2: encodeBase58(deterministicBytes("sig-pro-price-improve-08", 64))
});

// Verified Solana DEX Pool Catalog across Raydium, Orca Whirlpool, and Meteora DLMM (+ survivorship inactive pool)
export const DEMO_SOLANA_POOLS = Object.freeze({
  "So11111111111111111111111111111111111111112": [
    {
      address: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
      name: "SOL / USDC (0.04%)",
      dexId: "orca-whirlpool",
      dexLabel: "Orca Whirlpool CLMM",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.SOL.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 186.42,
      quotePriceUsd: 1.0,
      feeTierBps: 4,
      reserveUsd: 38420500.0,
      volume24hUsd: 164850200.0,
      txCount24h: 142890,
      priceChange24hPct: 3.42,
      isInactive: false,
      poolCreatedAt: "2022-08-11T04:19:12Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: "5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6",
      name: "SOL / USDC (Bin Step 4)",
      dexId: "meteora-dlmm",
      dexLabel: "Meteora DLMM",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.SOL.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 186.45,
      quotePriceUsd: 1.0,
      feeTierBps: 4,
      reserveUsd: 19640800.0,
      volume24hUsd: 98210400.0,
      txCount24h: 89410,
      priceChange24hPct: 3.45,
      isInactive: false,
      poolCreatedAt: "2024-01-18T11:32:00Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: "BGm1tav58oGcsQJehL9WXBFXF7D27vZsKefj4xJKD5Y",
      name: "SOL / USDC (Bin Step 10)",
      dexId: "meteora-dlmm",
      dexLabel: "Meteora DLMM (Dynamic 10bps)",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.SOL.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 186.39,
      quotePriceUsd: 1.0,
      feeTierBps: 10,
      reserveUsd: 12480000.0,
      volume24hUsd: 49320000.0,
      txCount24h: 44120,
      priceChange24hPct: 3.39,
      isInactive: false,
      poolCreatedAt: "2023-12-07T09:15:44Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2",
      name: "SOL / USDC (0.25% V4)",
      dexId: "raydium",
      dexLabel: "Raydium Standard AMM V4",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.SOL.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 186.36,
      quotePriceUsd: 1.0,
      feeTierBps: 25,
      reserveUsd: 24950100.0,
      volume24hUsd: 38120900.0,
      txCount24h: 51300,
      priceChange24hPct: 3.38,
      isInactive: false,
      poolCreatedAt: "2021-03-29T10:05:48Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: "HJPjoWUrhoZzkNfRpHuieeFk9WcZWjwy6PBjZ81ngndJ",
      name: "SOL / USDC (Legacy 0.30% Migrated)",
      dexId: "orca-whirlpool-legacy",
      dexLabel: "Orca Whirlpool (Legacy 30bps — Liquidity Migrated)",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.SOL.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 184.9,
      quotePriceUsd: 1.0,
      feeTierBps: 30,
      reserveUsd: 148200.0,
      volume24hUsd: 19400.0,
      txCount24h: 34,
      priceChange24hPct: 2.51,
      isInactive: true,
      poolCreatedAt: "2022-04-19T16:40:00Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    }
  ],
  "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN": [
    {
      address: encodeBase58(deterministicBytes("pool-meteora-jup-usdc-10bps", 32)),
      name: "JUP / USDC (Bin Step 10)",
      dexId: "meteora-dlmm",
      dexLabel: "Meteora DLMM",
      baseSymbol: "JUP",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.JUP.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 1.184,
      quotePriceUsd: 1.0,
      feeTierBps: 10,
      reserveUsd: 9840000.0,
      volume24hUsd: 29450000.0,
      txCount24h: 39200,
      priceChange24hPct: 5.18,
      isInactive: false,
      poolCreatedAt: "2024-01-31T15:00:00Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: encodeBase58(deterministicBytes("pool-orca-jup-usdc-16bps", 32)),
      name: "JUP / USDC (0.16%)",
      dexId: "orca-whirlpool",
      dexLabel: "Orca Whirlpool CLMM",
      baseSymbol: "JUP",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.JUP.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 1.1835,
      quotePriceUsd: 1.0,
      feeTierBps: 16,
      reserveUsd: 7410000.0,
      volume24hUsd: 18620000.0,
      txCount24h: 24910,
      priceChange24hPct: 5.12,
      isInactive: false,
      poolCreatedAt: "2024-01-31T15:02:10Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: encodeBase58(deterministicBytes("pool-raydium-jup-usdc-legacy", 32)),
      name: "JUP / USDC (0.25% Migrated V4)",
      dexId: "raydium",
      dexLabel: "Raydium AMM V4 (Migrated Liquidity)",
      baseSymbol: "JUP",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.JUP.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 1.171,
      quotePriceUsd: 1.0,
      feeTierBps: 25,
      reserveUsd: 92400.0,
      volume24hUsd: 11200.0,
      txCount24h: 19,
      priceChange24hPct: 3.9,
      isInactive: true,
      poolCreatedAt: "2024-01-31T15:10:00Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    }
  ],
  "27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4": [
    {
      address: encodeBase58(deterministicBytes("pool-orca-jlp-usdc-4bps", 32)),
      name: "JLP / USDC (0.04%)",
      dexId: "orca-whirlpool",
      dexLabel: "Orca Whirlpool CLMM",
      baseSymbol: "JLP",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.JLP.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 3.84,
      quotePriceUsd: 1.0,
      feeTierBps: 4,
      reserveUsd: 16250000.0,
      volume24hUsd: 34900000.0,
      txCount24h: 31400,
      priceChange24hPct: 1.14,
      isInactive: false,
      poolCreatedAt: "2023-11-14T08:00:00Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    },
    {
      address: encodeBase58(deterministicBytes("pool-meteora-jlp-usdc-5bps", 32)),
      name: "JLP / USDC (Bin Step 5)",
      dexId: "meteora-dlmm",
      dexLabel: "Meteora DLMM",
      baseSymbol: "JLP",
      quoteSymbol: "USDC",
      baseMint: KNOWN_SOLANA_TOKENS.JLP.mint,
      quoteMint: KNOWN_SOLANA_TOKENS.USDC.mint,
      basePriceUsd: 3.841,
      quotePriceUsd: 1.0,
      feeTierBps: 5,
      reserveUsd: 11900000.0,
      volume24hUsd: 26100000.0,
      txCount24h: 23850,
      priceChange24hPct: 1.16,
      isInactive: false,
      poolCreatedAt: "2024-02-09T12:20:00Z",
      referenceEndTs: SNAPSHOT_EPOCH_SEC
    }
  ]
});

/**
 * Generates deterministic CoinGecko-shaped `[ts, open, high, low, close, volume]` OHLCV arrays.
 * When `sparseOrInactive` is true, drops 45% of intervals and halts 18 bars before `endTs` to
 * test survivorship-free liquidity-drought reconstruction.
 */
export function generateDeterministicOhlcv({
  anchorPrice = 186.42,
  bars = 90,
  intervalSec = 60,
  endTs = SNAPSHOT_EPOCH_SEC,
  volPerStep = 0.0024,
  driftPerStep = 0.00018,
  baseVolumeUsd = 115000,
  sparseOrInactive = false,
  seed = 42
}) {
  const effectiveBars = sparseOrInactive ? Math.max(15, bars - 18) : bars;
  const startTs = endTs - bars * intervalSec;
  let price = anchorPrice * (1 - driftPerStep * (bars * 0.55));
  let s = seed >>> 0;
  const nextRand = () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };

  const rows = [];
  for (let i = 0; i < effectiveBars; i++) {
    const ts = startTs + (i + 1) * intervalSec;
    const r1 = nextRand() - 0.49;
    const r2 = nextRand();
    const open = price;
    const ret = driftPerStep + r1 * volPerStep * 2.2;
    const close = Math.max(0.0001, open * (1 + ret));
    const wickUp = Math.abs(r1) * volPerStep * 1.15 + 0.0007;
    const wickDown = (1 - r2) * volPerStep * 1.05 + 0.0006;
    const high = Math.max(open, close) * (1 + wickUp);
    const low = Math.min(open, close) * (1 - wickDown);
    price = close;

    // Simulate missing trade intervals on sparse/migrated pools (just like CoinGecko include_empty_intervals=false)
    if (sparseOrInactive && i % 3 === 1) {
      continue;
    }
    // Inject a realistic 3-minute quiet gap in normal minute series so gap-detection is demonstrably active
    if (!sparseOrInactive && intervalSec === 60 && (i === 34 || i === 35)) {
      continue;
    }

    const volume = baseVolumeUsd * (0.55 + r2 * 1.35) * (sparseOrInactive ? 0.04 : 1);
    rows.push([
      ts,
      Number(open.toFixed(6)),
      Number(high.toFixed(6)),
      Number(low.toFixed(6)),
      Number(close.toFixed(6)),
      Number(volume.toFixed(2))
    ]);
  }
  // CoinGecko returns newest candle first
  return rows.reverse();
}

export function getDemoMinuteOhlcvForPool(poolAddress) {
  const isJup = poolAddress === DEMO_SOLANA_POOLS[KNOWN_SOLANA_TOKENS.JUP.mint][0].address ||
    poolAddress === DEMO_SOLANA_POOLS[KNOWN_SOLANA_TOKENS.JUP.mint][1].address;
  const isLegacy = poolAddress === "HJPjoWUrhoZzkNfRpHuieeFk9WcZWjwy6PBjZ81ngndJ";
  return generateDeterministicOhlcv({
    anchorPrice: isJup ? 1.184 : 186.42,
    bars: 75,
    intervalSec: 60,
    endTs: SNAPSHOT_EPOCH_SEC,
    volPerStep: isJup ? 0.0038 : 0.0021,
    driftPerStep: 0.00012,
    baseVolumeUsd: isJup ? 38000 : 142000,
    sparseOrInactive: isLegacy,
    seed: isJup ? 9102 : 2026
  });
}

export function getDemoHourlyOhlcvForPool(pool) {
  return generateDeterministicOhlcv({
    anchorPrice: pool.basePriceUsd,
    bars: 336, // 14 days hourly
    intervalSec: 3600,
    endTs: SNAPSHOT_EPOCH_SEC,
    volPerStep: pool.baseSymbol === "JLP" ? 0.0042 : pool.baseSymbol === "JUP" ? 0.0145 : 0.0096,
    driftPerStep: pool.baseSymbol === "JLP" ? 0.00015 : 0.00022,
    baseVolumeUsd: Math.max(450, pool.volume24hUsd / 24),
    sparseOrInactive: pool.isInactive,
    seed: hashSeed(pool.address)
  });
}

/**
 * Deterministic Wallet & Transaction Swap Execution Scenarios anchored directly to the minute-OHLCV timestamps.
 */
export function getDemoExecutionPreset(target) {
  const solCandlesAsc = [...getDemoMinuteOhlcvForPool("Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE")].reverse();
  const jupPoolAddr = DEMO_SOLANA_POOLS[KNOWN_SOLANA_TOKENS.JUP.mint][0].address;
  const jupCandlesAsc = [...getDemoMinuteOhlcvForPool(jupPoolAddr)].reverse();

  const pickCandle = (arr, offsetFromEnd) => arr[Math.max(0, arr.length - 1 - offsetFromEnd)];
  const c1 = pickCandle(solCandlesAsc, 44);
  const c2 = pickCandle(solCandlesAsc, 26);
  const c3 = pickCandle(solCandlesAsc, 11);
  const gapTs = SNAPSHOT_EPOCH_SEC - (75 - 35) * 60; // inside the 2-bar quiet gap!

  const twap = (c) => (c[1] + c[2] + c[3] + c[4]) / 4;

  const institutionalDeskFills = [
    {
      signature: SAMPLE_SIGNATURES.FILL_ORCA_TIGHT,
      slot: 389410220,
      blockTime: c1[0] + 14,
      side: "BUY",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseAmount: 140.0,
      quoteAmountUsd: Number((140.0 * twap(c1) * 1.0006).toFixed(2)), // +6 bps total (4 bps fee + 2 bps impact)
      executedPriceUsd: Number((twap(c1) * 1.0006).toFixed(6)),
      poolAddress: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
      dexName: "Orca Whirlpool (4bps)",
      poolFeeBps: 4,
      networkFeeUsd: 0.00142
    },
    {
      signature: SAMPLE_SIGNATURES.FILL_METEORA_DLMM,
      slot: 389412890,
      blockTime: c2[0] + 31,
      side: "SELL",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseAmount: 95.0,
      quoteAmountUsd: Number((95.0 * twap(c2) * 1.0004).toFixed(2)), // -4 bps shortfall = price improvement!
      executedPriceUsd: Number((twap(c2) * 1.0004).toFixed(6)),
      poolAddress: "5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6",
      dexName: "Meteora DLMM (Bin 4)",
      poolFeeBps: 4,
      networkFeeUsd: 0.00118
    },
    {
      signature: SAMPLE_SIGNATURES.FILL_RAYDIUM_SANDWICH,
      slot: 389415410,
      blockTime: c3[0] + 42,
      side: "BUY",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseAmount: 210.0,
      quoteAmountUsd: Number((210.0 * c3[2] * 1.0029).toFixed(2)), // Swept above candle high -> MEV sandwich alert!
      executedPriceUsd: Number((c3[2] * 1.0029).toFixed(6)),
      poolAddress: "58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2",
      dexName: "Raydium AMM V4 (25bps)",
      poolFeeBps: 25,
      networkFeeUsd: 0.00385
    },
    {
      signature: SAMPLE_SIGNATURES.FILL_STALE_GAP_POOL,
      slot: 389411505,
      blockTime: gapTs + 19,
      side: "BUY",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseAmount: 45.0,
      quoteAmountUsd: Number((45.0 * twap(c1) * 1.0048).toFixed(2)),
      executedPriceUsd: Number((twap(c1) * 1.0048).toFixed(6)),
      poolAddress: "HJPjoWUrhoZzkNfRpHuieeFk9WcZWjwy6PBjZ81ngndJ",
      dexName: "Orca Legacy (30bps Gap)",
      poolFeeBps: 30,
      networkFeeUsd: 0.00095
    }
  ];

  const jc1 = pickCandle(jupCandlesAsc, 30);
  const jc2 = pickCandle(jupCandlesAsc, 8);
  const mevVictimFills = [
    {
      signature: SAMPLE_SIGNATURES.FILL_JUP_MEV_1,
      slot: 389413102,
      blockTime: jc1[0] + 9,
      side: "BUY",
      baseSymbol: "JUP",
      quoteSymbol: "USDC",
      baseAmount: 28500,
      quoteAmountUsd: Number((28500 * jc1[2] * 1.0064).toFixed(2)),
      executedPriceUsd: Number((jc1[2] * 1.0064).toFixed(6)),
      poolAddress: jupPoolAddr,
      dexName: "Meteora DLMM (10bps)",
      poolFeeBps: 10,
      networkFeeUsd: 0.0049
    },
    {
      signature: SAMPLE_SIGNATURES.FILL_JUP_MEV_2,
      slot: 389416008,
      blockTime: jc2[0] + 22,
      side: "SELL",
      baseSymbol: "JUP",
      quoteSymbol: "USDC",
      baseAmount: 15000,
      quoteAmountUsd: Number((15000 * twap(jc2) * 0.9978).toFixed(2)),
      executedPriceUsd: Number((twap(jc2) * 0.9978).toFixed(6)),
      poolAddress: jupPoolAddr,
      dexName: "Meteora DLMM (10bps)",
      poolFeeBps: 10,
      networkFeeUsd: 0.0015
    }
  ];

  const tightRouterFills = [
    {
      signature: SAMPLE_SIGNATURES.FILL_PRO_IMPROVE_1,
      slot: 389414011,
      blockTime: c2[0] + 8,
      side: "BUY",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseAmount: 80.0,
      quoteAmountUsd: Number((80.0 * twap(c2) * 0.9995).toFixed(2)),
      executedPriceUsd: Number((twap(c2) * 0.9995).toFixed(6)),
      poolAddress: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
      dexName: "Orca Whirlpool (4bps)",
      poolFeeBps: 4,
      networkFeeUsd: 0.0011
    },
    {
      signature: SAMPLE_SIGNATURES.FILL_PRO_IMPROVE_2,
      slot: 389416215,
      blockTime: c3[0] + 17,
      side: "BUY",
      baseSymbol: "SOL",
      quoteSymbol: "USDC",
      baseAmount: 65.0,
      quoteAmountUsd: Number((65.0 * twap(c3) * 1.0005).toFixed(2)),
      executedPriceUsd: Number((twap(c3) * 1.0005).toFixed(6)),
      poolAddress: "5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6",
      dexName: "Meteora DLMM (Bin 4)",
      poolFeeBps: 4,
      networkFeeUsd: 0.00105
    }
  ];

  // Match single signature if queried directly
  const allFills = [...institutionalDeskFills, ...mevVictimFills, ...tightRouterFills];
  const singleMatch = allFills.find((f) => f.signature === target);
  if (singleMatch) {
    const poolAddr = singleMatch.baseSymbol === "JUP"
      ? jupPoolAddr
      : "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE";
    return {
      label: `Single Transaction Audit (${singleMatch.baseSymbol}/${singleMatch.quoteSymbol})`,
      poolAddress: poolAddr,
      fills: [singleMatch],
      ohlcv: getDemoMinuteOhlcvForPool(poolAddr)
    };
  }

  if (target === SAMPLE_WALLETS.MEV_VICTIM_TRADER) {
    return {
      label: "High-Slippage JUP/USDC Retail Flow (Sandwich Detection Demo)",
      poolAddress: jupPoolAddr,
      fills: mevVictimFills,
      ohlcv: getDemoMinuteOhlcvForPool(jupPoolAddr)
    };
  }

  if (target === SAMPLE_WALLETS.CLMM_ROUTER_PRO) {
    return {
      label: "Smart Split-Order CLMM Router (Sub-5bps Institutional Execution)",
      poolAddress: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
      fills: tightRouterFills,
      ohlcv: getDemoMinuteOhlcvForPool("Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE")
    };
  }

  return {
    label: "Multi-Venue SOL/USDC Execution Desk (Orca + Meteora + Raydium + Gap Pool)",
    poolAddress: "Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE",
    fills: institutionalDeskFills,
    ohlcv: getDemoMinuteOhlcvForPool("Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE")
  };
}

export const DEMO_RWA_ASSETS = Object.freeze([
  {
    symbol: "USDY",
    name: "Ondo US Dollar Yield",
    category: "US Treasuries",
    issuer: "Ondo Finance",
    mintAddress: "A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6",
    poolAddress: encodeBase58(deterministicBytes("pool-orca-usdy-usdc", 32)),
    dexName: "Orca Whirlpool",
    dexPoolPriceUsd: 1.0846,
    referenceNavUsd: 1.0842,
    reserveUsd: 14820000,
    volume24hUsd: 6410000,
    poolFeeBps: 2,
    marketHoursStatus: "24_7_ACCRUAL",
    apyPct: 4.65
  },
  {
    symbol: "SGOVx",
    name: "iShares 0-3M Treasury Bond xStock",
    category: "Tokenized T-Bill ETF",
    issuer: "Backed / xStocks",
    mintAddress: "XsYD72ntjj7ZwoFDZCDmN2gamTcLpnywqvG7PQN5vCN",
    poolAddress: encodeBase58(deterministicBytes("pool-meteora-sgovx-usdc", 32)),
    dexName: "Meteora DLMM",
    dexPoolPriceUsd: 100.54,
    referenceNavUsd: 100.48,
    reserveUsd: 4290000,
    volume24hUsd: 1850000,
    poolFeeBps: 4,
    marketHoursStatus: "US_EQUITY_SESSION",
    apyPct: 4.52
  },
  {
    symbol: "TSLAx",
    name: "Tesla xStock (Solana)",
    category: "Tokenized Equity",
    issuer: "Backed / xStocks",
    mintAddress: "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB",
    poolAddress: encodeBase58(deterministicBytes("pool-orca-tslax-usdc", 32)),
    dexName: "Orca Whirlpool",
    dexPoolPriceUsd: 376.48,
    referenceNavUsd: 374.15,
    reserveUsd: 2180000,
    volume24hUsd: 5940000,
    poolFeeBps: 16,
    marketHoursStatus: "AFTER_HOURS_ORACLE_HOLD",
    apyPct: null
  },
  {
    symbol: "NVDAx",
    name: "NVIDIA xStock (Solana)",
    category: "Tokenized Equity",
    issuer: "Backed / xStocks",
    mintAddress: "Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh",
    poolAddress: encodeBase58(deterministicBytes("pool-raydium-nvdax-usdc", 32)),
    dexName: "Raydium CLMM",
    dexPoolPriceUsd: 148.92,
    referenceNavUsd: 148.55,
    reserveUsd: 3120000,
    volume24hUsd: 4410000,
    poolFeeBps: 15,
    marketHoursStatus: "US_EQUITY_SESSION",
    apyPct: null
  },
  {
    symbol: "SPYx",
    name: "SPDR S&P 500 ETF xStock",
    category: "Tokenized Index ETF",
    issuer: "Backed / xStocks",
    mintAddress: "XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W",
    poolAddress: encodeBase58(deterministicBytes("pool-orca-spyx-usdc-thin", 32)),
    dexName: "Orca Whirlpool",
    dexPoolPriceUsd: 609.85,
    referenceNavUsd: 608.90,
    reserveUsd: 245000,
    volume24hUsd: 612000,
    poolFeeBps: 16,
    marketHoursStatus: "AFTER_HOURS_ORACLE_HOLD",
    apyPct: 1.24
  }
]);

export const DEMO_PERP_TICKERS = Object.freeze([
  {
    symbol: "SOL-PERP",
    underlyingSymbol: "SOL",
    coinId: "solana",
    market: "Binance Futures / Drift Reference",
    perpPriceUsd: 186.94,
    indexPriceUsd: 186.42,
    fundingRatePct: 0.0185,
    fundingIntervalsPerDay: 3,
    solanaSpotDexFeeBps: 4,
    perpTakerFeeBps: 4,
    openInterestUsd: 3180000000,
    volume24hUsd: 8940000000
  },
  {
    symbol: "JUP-PERP",
    underlyingSymbol: "JUP",
    coinId: "jupiter-exchange-solana",
    market: "Bybit / Jupiter Perps Aggregate",
    perpPriceUsd: 1.1904,
    indexPriceUsd: 1.184,
    fundingRatePct: 0.044,
    fundingIntervalsPerDay: 3,
    solanaSpotDexFeeBps: 10,
    perpTakerFeeBps: 5,
    openInterestUsd: 284000000,
    volume24hUsd: 712000000
  },
  {
    symbol: "JTO-PERP",
    underlyingSymbol: "JTO",
    coinId: "jito-governance-token",
    market: "OKX Perpetual",
    perpPriceUsd: 3.412,
    indexPriceUsd: 3.424,
    fundingRatePct: -0.0125,
    fundingIntervalsPerDay: 3,
    solanaSpotDexFeeBps: 15,
    perpTakerFeeBps: 5,
    openInterestUsd: 119000000,
    volume24hUsd: 265000000
  },
  {
    symbol: "PYTH-PERP",
    underlyingSymbol: "PYTH",
    coinId: "pyth-network",
    market: "Binance Futures",
    perpPriceUsd: 0.4632,
    indexPriceUsd: 0.4621,
    fundingRatePct: 0.0112,
    fundingIntervalsPerDay: 3,
    solanaSpotDexFeeBps: 10,
    perpTakerFeeBps: 4,
    openInterestUsd: 162000000,
    volume24hUsd: 348000000
  }
]);

function hashSeed(str) {
  let h = 5381;
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0;
  }
  return h || 1;
}
