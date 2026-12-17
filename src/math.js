/**
 * SolGecko Sentinel — Quantitative Math, Survivorship-Free OHLCV & Solana Parsing Engine
 * Pure zero-dependency ES module runnable identically in Cloudflare Workers, Node 18+, and Browser.
 */

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map([...BASE58_ALPHABET].map((ch, idx) => [ch, BigInt(idx)]));

export const COINGECKO_ATTRIBUTION = Object.freeze({
  text: "Data powered by CoinGecko API",
  url: "https://www.coingecko.com/en/api",
  guideUrl: "https://support.coingecko.com/hc/en-us/articles/4538771776153"
});

/**
 * Cryptographic byte-accurate Base58 decoder for Solana addresses (32 bytes) & Ed25519 signatures (64 bytes).
 */
export function decodeBase58(input) {
  if (typeof input !== "string" || input.length === 0 || input.length > 128) {
    throw new Error("Base58 input must be a non-empty string <= 128 chars");
  }
  let leadingZeros = 0;
  while (leadingZeros < input.length && input[leadingZeros] === "1") {
    leadingZeros++;
  }
  let num = 0n;
  for (let i = leadingZeros; i < input.length; i++) {
    const val = BASE58_MAP.get(input[i]);
    if (val === undefined) {
      throw new Error(`Invalid Base58 character '${input[i]}' at index ${i}`);
    }
    num = num * 58n + val;
  }
  const tailBytes = [];
  while (num > 0n) {
    tailBytes.push(Number(num & 0xffn));
    num >>= 8n;
  }
  tailBytes.reverse();
  const out = new Uint8Array(leadingZeros + tailBytes.length);
  out.set(tailBytes, leadingZeros);
  return out;
}

export function encodeBase58(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : Uint8Array.from(bytes);
  let leadingZeros = 0;
  while (leadingZeros < u8.length && u8[leadingZeros] === 0) {
    leadingZeros++;
  }
  let num = 0n;
  for (let i = leadingZeros; i < u8.length; i++) {
    num = (num << 8n) + BigInt(u8[i]);
  }
  const chars = [];
  while (num > 0n) {
    const rem = Number(num % 58n);
    chars.push(BASE58_ALPHABET[rem]);
    num = num / 58n;
  }
  chars.reverse();
  return "1".repeat(leadingZeros) + chars.join("");
}

export function isValidSolanaAddress(value) {
  if (typeof value !== "string" || value.length < 32 || value.length > 44) return false;
  try {
    return decodeBase58(value).length === 32;
  } catch {
    return false;
  }
}

export function isValidSolanaSignature(value) {
  if (typeof value !== "string" || value.length < 80 || value.length > 90) return false;
  try {
    return decodeBase58(value).length === 64;
  } catch {
    return false;
  }
}

export function classifySolanaTarget(raw) {
  const trimmed = typeof raw === "string" ? raw.trim() : "";
  if (!trimmed) {
    return { valid: false, kind: "invalid", error: "Missing Solana wallet address or transaction signature." };
  }
  try {
    const bytes = decodeBase58(trimmed);
    if (bytes.length === 32) {
      return { valid: true, kind: "address", byteLength: 32, normalized: trimmed };
    }
    if (bytes.length === 64) {
      return { valid: true, kind: "signature", byteLength: 64, normalized: trimmed };
    }
    return {
      valid: false,
      kind: "invalid",
      byteLength: bytes.length,
      error: `Expected 32-byte Solana public key or 64-byte signature, decoded ${bytes.length} bytes.`
    };
  } catch (err) {
    return { valid: false, kind: "invalid", error: err.message };
  }
}

/**
 * Survivorship-Free OHLCV Normalizer.
 * CoinGecko `/ohlcv/{timeframe}` omits zero-trade intervals by default (`include_empty_intervals=false`)
 * and migrated/abandoned pools stop printing fresh candles. Averaging only printed candles inflates
 * active time-in-range and hides liquidity droughts. This function reconstructs missing intervals
 * explicitly (`volume = 0`, `syntheticGap = true`) and measures liquidity continuity.
 */
export function normalizeSurvivorshipOhlcv(rawList, options = {}) {
  const intervalSec = Math.max(1, Number(options.intervalSec || 60));
  const maxFillBars = Math.max(1, Number(options.maxFillBars || 1440));
  const referenceEndTs = options.referenceEndTs ? Number(options.referenceEndTs) : null;

  if (!Array.isArray(rawList) || rawList.length === 0) {
    return {
      candles: [],
      observedBars: 0,
      syntheticGapBars: 0,
      trailingDroughtBars: 0,
      liquidityContinuityRatio: 0,
      isStaleTerminal: true
    };
  }

  const byBucket = new Map();
  for (const row of rawList) {
    if (!Array.isArray(row) || row.length < 6) continue;
    const ts = Math.floor(Number(row[0]) / intervalSec) * intervalSec;
    const open = Number(row[1]);
    const high = Number(row[2]);
    const low = Number(row[3]);
    const close = Number(row[4]);
    const volume = Math.max(0, Number(row[5] || 0));
    if (!Number.isFinite(ts) || !Number.isFinite(open) || !Number.isFinite(close) || close <= 0) continue;
    byBucket.set(ts, {
      ts,
      open,
      high: Math.max(high, open, close),
      low: Math.min(low > 0 ? low : close, open, close),
      close,
      volume,
      syntheticGap: false
    });
  }

  const sortedObserved = [...byBucket.values()].sort((a, b) => a.ts - b.ts);
  if (sortedObserved.length === 0) {
    return {
      candles: [],
      observedBars: 0,
      syntheticGapBars: 0,
      trailingDroughtBars: 0,
      liquidityContinuityRatio: 0,
      isStaleTerminal: true
    };
  }

  const candles = [];
  let syntheticGapBars = 0;

  for (let i = 0; i < sortedObserved.length; i++) {
    const cur = sortedObserved[i];
    if (i > 0) {
      const prev = sortedObserved[i - 1];
      const missingSteps = Math.round((cur.ts - prev.ts) / intervalSec) - 1;
      const stepsToFill = Math.min(Math.max(0, missingSteps), maxFillBars);
      for (let step = 1; step <= stepsToFill; step++) {
        candles.push({
          ts: prev.ts + step * intervalSec,
          open: prev.close,
          high: prev.close,
          low: prev.close,
          close: prev.close,
          volume: 0,
          syntheticGap: true
        });
        syntheticGapBars++;
      }
    }
    candles.push(cur);
  }

  let trailingDroughtBars = 0;
  if (referenceEndTs && Number.isFinite(referenceEndTs)) {
    const endBucket = Math.floor(referenceEndTs / intervalSec) * intervalSec;
    const last = candles[candles.length - 1];
    if (endBucket > last.ts) {
      const droughtSteps = Math.min(Math.round((endBucket - last.ts) / intervalSec), maxFillBars);
      for (let step = 1; step <= droughtSteps; step++) {
        candles.push({
          ts: last.ts + step * intervalSec,
          open: last.close,
          high: last.close,
          low: last.close,
          close: last.close,
          volume: 0,
          syntheticGap: true,
          trailingDrought: true
        });
        syntheticGapBars++;
        trailingDroughtBars++;
      }
    }
  }

  const totalBars = candles.length;
  const observedBars = sortedObserved.length;
  const liquidityContinuityRatio = totalBars > 0 ? round(observedBars / totalBars, 4) : 0;

  return {
    candles,
    observedBars,
    syntheticGapBars,
    trailingDroughtBars,
    liquidityContinuityRatio,
    isStaleTerminal: trailingDroughtBars >= 5 || liquidityContinuityRatio < 0.55
  };
}

/**
 * Matches a swap timestamp (Unix seconds) against normalized 1-minute CoinGecko pool OHLCV candles.
 */
export function matchFillToMinuteCandle(blockTimeSec, normalizedCandles, maxSkewSec = 300) {
  if (!Array.isArray(normalizedCandles) || normalizedCandles.length === 0) {
    return { matched: false, matchType: "UNMATCHED", candle: null, skewSec: null };
  }
  const bucketTs = Math.floor(Number(blockTimeSec) / 60) * 60;
  let nearest = null;
  let minSkew = Infinity;

  for (const c of normalizedCandles) {
    if (c.ts === bucketTs) {
      return {
        matched: true,
        matchType: c.syntheticGap ? "FORWARD_FILLED_GAP" : "EXACT_MINUTE",
        candle: c,
        skewSec: Number(blockTimeSec) - c.ts
      };
    }
    const skew = Math.abs(c.ts - bucketTs);
    if (skew < minSkew) {
      minSkew = skew;
      nearest = c;
    }
  }

  if (nearest && minSkew <= maxSkewSec) {
    return {
      matched: true,
      matchType: "NEAREST_FALLBACK",
      candle: nearest,
      skewSec: Number(blockTimeSec) - nearest.ts
    };
  }
  return { matched: false, matchType: "UNMATCHED", candle: null, skewSec: minSkew };
}

/**
 * Computes Implementation Shortfall (bps & USD) and decomposes explicit DEX fee vs hidden slippage / MEV leakage.
 * Convention:
 *  - BUY base token: paying more than CoinGecko minute TWAP => positive shortfallBps (adverse cost).
 *  - SELL base token: receiving less than CoinGecko minute TWAP => positive shortfallBps (adverse cost).
 *  - Negative shortfallBps => price improvement relative to minute TWAP benchmark.
 */
export function computeExecutionShortfall({
  side,
  executedPriceUsd,
  referencePriceUsd,
  notionalUsd,
  poolFeeBps = 25,
  networkFeeUsd = 0.0009,
  candleHighUsd = null,
  candleLowUsd = null,
  syntheticGap = false
}) {
  const normSide = String(side || "BUY").toUpperCase() === "SELL" ? "SELL" : "BUY";
  const exec = Number(executedPriceUsd);
  const ref = Number(referencePriceUsd);
  const notional = Math.max(0, Number(notionalUsd || 0));
  const feeBps = Math.max(0, Number(poolFeeBps || 0));
  const netFee = Math.max(0, Number(networkFeeUsd || 0));

  if (!Number.isFinite(exec) || exec <= 0 || !Number.isFinite(ref) || ref <= 0) {
    throw new Error("executedPriceUsd and referencePriceUsd must be positive finite numbers.");
  }

  const rawDiffRatio = normSide === "BUY" ? (exec - ref) / ref : (ref - exec) / ref;
  const shortfallBps = rawDiffRatio * 10000;
  const shortfallUsd = notional * (shortfallBps / 10000);
  const explicitPoolFeeUsd = notional * (feeBps / 10000);
  const signedExcessBps = shortfallBps - feeBps;
  const hiddenSlippageBps = Math.max(0, signedExcessBps);
  const hiddenSlippageUsd = notional * (hiddenSlippageBps / 10000);
  const totalAllInCostUsd = Math.max(0, shortfallUsd) + netFee;

  const outsideEnvelope =
    (normSide === "BUY" && Number.isFinite(candleHighUsd) && candleHighUsd > 0 && exec > candleHighUsd * 1.0008) ||
    (normSide === "SELL" && Number.isFinite(candleLowUsd) && candleLowUsd > 0 && exec < candleLowUsd * 0.9992);

  let qualityGrade = "INSTITUTIONAL_TIGHT";
  if (shortfallBps <= 0) {
    qualityGrade = "PRICE_IMPROVEMENT";
  } else if (outsideEnvelope || hiddenSlippageBps > 35) {
    qualityGrade = "MEV_SANDWICH_ALERT";
  } else if (hiddenSlippageBps > 10 || syntheticGap) {
    qualityGrade = "ELEVATED_IMPACT";
  }

  return {
    side: normSide,
    executedPriceUsd: round(exec, 6),
    referencePriceUsd: round(ref, 6),
    notionalUsd: round(notional, 2),
    poolFeeBps: round(feeBps, 2),
    shortfallBps: round(shortfallBps, 2),
    shortfallUsd: round(shortfallUsd, 4),
    explicitPoolFeeUsd: round(explicitPoolFeeUsd, 4),
    signedExcessBps: round(signedExcessBps, 2),
    hiddenSlippageBps: round(hiddenSlippageBps, 2),
    hiddenSlippageUsd: round(hiddenSlippageUsd, 4),
    networkFeeUsd: round(netFee, 5),
    totalAllInCostUsd: round(totalAllInCostUsd, 4),
    outsideCandleEnvelope: Boolean(outsideEnvelope),
    qualityGrade
  };
}

/**
 * Audits an array of Solana swap fills against survivorship-normalized CoinGecko minute OHLCV candles.
 */
export function auditExecutionFills(fills, rawOhlcvList, options = {}) {
  const referenceEndTs =
    options.referenceEndTs ||
    (fills.length > 0 ? Math.max(...fills.map((f) => Number(f.blockTime || 0))) : null);
  const survivorship = normalizeSurvivorshipOhlcv(rawOhlcvList, {
    intervalSec: 60,
    referenceEndTs
  });

  const auditedFills = [];
  let totalNotionalUsd = 0;
  let weightedShortfallNum = 0;
  let weightedHiddenNum = 0;
  let totalShortfallUsd = 0;
  let totalHiddenSlippageUsd = 0;
  let totalExplicitFeesUsd = 0;
  let mevAlertCount = 0;
  let staleGapFillCount = 0;

  for (const fill of fills) {
    const match = matchFillToMinuteCandle(fill.blockTime, survivorship.candles);
    const candle = match.candle;
    const twap = candle
      ? (candle.open + candle.high + candle.low + candle.close) / 4
      : Number(fill.fallbackReferencePriceUsd || fill.executedPriceUsd);
    const vwapMid = candle ? (candle.high + candle.low) / 2 : twap;

    const metrics = computeExecutionShortfall({
      side: fill.side,
      executedPriceUsd: fill.executedPriceUsd,
      referencePriceUsd: twap,
      notionalUsd: fill.quoteAmountUsd,
      poolFeeBps: fill.poolFeeBps ?? 25,
      networkFeeUsd: fill.networkFeeUsd ?? 0.00085,
      candleHighUsd: candle ? candle.high : null,
      candleLowUsd: candle ? candle.low : null,
      syntheticGap: candle ? candle.syntheticGap : true
    });

    if (metrics.qualityGrade === "MEV_SANDWICH_ALERT") mevAlertCount++;
    if (match.matchType !== "EXACT_MINUTE") staleGapFillCount++;

    totalNotionalUsd += metrics.notionalUsd;
    weightedShortfallNum += metrics.shortfallBps * metrics.notionalUsd;
    weightedHiddenNum += metrics.hiddenSlippageBps * metrics.notionalUsd;
    totalShortfallUsd += metrics.shortfallUsd;
    totalHiddenSlippageUsd += metrics.hiddenSlippageUsd;
    totalExplicitFeesUsd += metrics.explicitPoolFeeUsd + metrics.networkFeeUsd;

    auditedFills.push({
      signature: fill.signature,
      slot: fill.slot,
      blockTime: fill.blockTime,
      isoTime: new Date(fill.blockTime * 1000).toISOString(),
      dexName: fill.dexName || "Solana DEX",
      poolAddress: fill.poolAddress,
      pair: `${fill.baseSymbol || "SOL"}/${fill.quoteSymbol || "USDC"}`,
      baseSymbol: fill.baseSymbol || "SOL",
      quoteSymbol: fill.quoteSymbol || "USDC",
      baseAmount: round(Number(fill.baseAmount || 0), 6),
      quoteAmountUsd: metrics.notionalUsd,
      candleMatchType: match.matchType,
      candleTwapUsd: round(twap, 6),
      candleMidUsd: round(vwapMid, 6),
      candleVolumeUsd: candle ? round(candle.volume, 2) : 0,
      ...metrics
    });
  }

  const vwShortfallBps = totalNotionalUsd > 0 ? weightedShortfallNum / totalNotionalUsd : 0;
  const vwHiddenSlippageBps = totalNotionalUsd > 0 ? weightedHiddenNum / totalNotionalUsd : 0;

  return {
    summary: {
      fillCount: auditedFills.length,
      totalVolumeUsd: round(totalNotionalUsd, 2),
      volumeWeightedShortfallBps: round(vwShortfallBps, 2),
      volumeWeightedHiddenSlippageBps: round(vwHiddenSlippageBps, 2),
      netShortfallUsd: round(totalShortfallUsd, 2),
      hiddenSlippageUsd: round(totalHiddenSlippageUsd, 2),
      explicitFeesUsd: round(totalExplicitFeesUsd, 4),
      mevSandwichAlerts: mevAlertCount,
      staleOrGapFills: staleGapFillCount,
      benchmarkMethodology: "CoinGecko Onchain 1-Minute Pool OHLCV TWAP ((O+H+L+C)/4) with forward-filled drought detection"
    },
    survivorship: {
      observedMinuteBars: survivorship.observedBars,
      syntheticZeroVolumeBars: survivorship.syntheticGapBars,
      trailingDroughtBars: survivorship.trailingDroughtBars,
      liquidityContinuityRatio: survivorship.liquidityContinuityRatio,
      isStaleTerminal: survivorship.isStaleTerminal
    },
    fills: auditedFills,
    candles: survivorship.candles.slice(-75)
  };
}

/**
 * Parses a real Solana `getTransaction` (`jsonParsed`) response into normalized token swap fills
 * by inspecting owner SPL token balance deltas (`preTokenBalances` vs `postTokenBalances`) + native SOL lamports.
 */
export function extractSwapsFromParsedTx(txResponse, ownerHint = null, knownTokenMap = {}) {
  if (!txResponse || !txResponse.meta || txResponse.meta.err) return [];
  const tx = txResponse.transaction || {};
  const msg = tx.message || {};
  const signatures = tx.signatures || [];
  const signature = signatures[0] || "unknown_signature";
  const accountKeys = (msg.accountKeys || []).map((k) => (typeof k === "string" ? k : k.pubkey));
  const signer = ownerHint || accountKeys[0];
  if (!signer) return [];

  const deltasByMint = new Map();
  const pre = txResponse.meta.preTokenBalances || [];
  const post = txResponse.meta.postTokenBalances || [];

  const keyFor = (b) => `${b.owner || accountKeys[b.accountIndex] || ""}:${b.mint}`;
  const preMap = new Map();
  for (const b of pre) {
    const owner = b.owner || accountKeys[b.accountIndex];
    if (owner === signer) {
      preMap.set(keyFor(b), Number(b.uiTokenAmount?.uiAmountString ?? b.uiTokenAmount?.uiAmount ?? 0));
    }
  }
  const seenKeys = new Set();
  for (const b of post) {
    const owner = b.owner || accountKeys[b.accountIndex];
    if (owner !== signer) continue;
    const k = keyFor(b);
    seenKeys.add(k);
    const before = preMap.get(k) || 0;
    const after = Number(b.uiTokenAmount?.uiAmountString ?? b.uiTokenAmount?.uiAmount ?? 0);
    const diff = after - before;
    if (Math.abs(diff) > 1e-9) {
      deltasByMint.set(b.mint, (deltasByMint.get(b.mint) || 0) + diff);
    }
  }
  for (const [k, before] of preMap.entries()) {
    if (!seenKeys.has(k)) {
      const mint = k.split(":")[1];
      deltasByMint.set(mint, (deltasByMint.get(mint) || 0) - before);
    }
  }

  // Native SOL balance delta (excluding tx fee) if signer unwrapped/wrapped SOL directly
  const signerIdx = accountKeys.indexOf(signer);
  const feeLamports = Number(txResponse.meta.fee || 5000);
  if (
    signerIdx >= 0 &&
    Array.isArray(txResponse.meta.preBalances) &&
    Array.isArray(txResponse.meta.postBalances)
  ) {
    const solMint = "So11111111111111111111111111111111111111112";
    if (!deltasByMint.has(solMint)) {
      const lamportDelta =
        Number(txResponse.meta.postBalances[signerIdx]) -
        Number(txResponse.meta.preBalances[signerIdx]) +
        feeLamports;
      const solDelta = lamportDelta / 1e9;
      if (Math.abs(solDelta) > 0.0005) {
        deltasByMint.set(solMint, solDelta);
      }
    }
  }

  const inflows = [];
  const outflows = [];
  for (const [mint, delta] of deltasByMint.entries()) {
    if (delta > 0) inflows.push({ mint, amount: delta });
    else if (delta < 0) outflows.push({ mint, amount: Math.abs(delta) });
  }
  if (inflows.length === 0 || outflows.length === 0) return [];

  const STABLE_MINTS = new Set([
    "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", // USDC
    "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"  // USDT
  ]);

  const received = inflows[0];
  const spent = outflows[0];
  const receivedInfo = knownTokenMap[received.mint] || { symbol: shortMint(received.mint), priceUsd: null };
  const spentInfo = knownTokenMap[spent.mint] || { symbol: shortMint(spent.mint), priceUsd: null };

  let side = "BUY";
  let baseMint = received.mint;
  let quoteMint = spent.mint;
  let baseAmount = received.amount;
  let quoteAmount = spent.amount;

  if (STABLE_MINTS.has(received.mint) && !STABLE_MINTS.has(spent.mint)) {
    side = "SELL";
    baseMint = spent.mint;
    quoteMint = received.mint;
    baseAmount = spent.amount;
    quoteAmount = received.amount;
  }

  const quotePriceUsd = STABLE_MINTS.has(quoteMint)
    ? 1.0
    : Number(knownTokenMap[quoteMint]?.priceUsd || 1.0);
  const quoteAmountUsd = quoteAmount * quotePriceUsd;
  const executedPriceUsd = baseAmount > 0 ? quoteAmountUsd / baseAmount : 0;
  if (executedPriceUsd <= 0) return [];

  const baseMeta = knownTokenMap[baseMint] || { symbol: shortMint(baseMint) };
  const quoteMeta = knownTokenMap[quoteMint] || { symbol: STABLE_MINTS.has(quoteMint) ? "USDC" : shortMint(quoteMint) };
  const solPriceUsd = Number(knownTokenMap["So11111111111111111111111111111111111111112"]?.priceUsd || 185);

  return [
    {
      signature,
      slot: txResponse.slot || 0,
      blockTime: txResponse.blockTime || Math.floor(Date.now() / 1000),
      side,
      baseMint,
      quoteMint,
      baseSymbol: baseMeta.symbol || receivedInfo.symbol,
      quoteSymbol: quoteMeta.symbol || spentInfo.symbol,
      baseAmount,
      quoteAmountUsd,
      executedPriceUsd,
      poolAddress: knownTokenMap.defaultPoolAddress || null,
      dexName: knownTokenMap.defaultDexName || "Solana Onchain Router",
      poolFeeBps: Number(knownTokenMap.defaultPoolFeeBps ?? 20),
      networkFeeUsd: (feeLamports / 1e9) * solPriceUsd
    }
  ];
}

/**
 * Constant-Product Full-Range Impermanent Loss (Uniswap v2 / Raydium Standard AMM v4).
 * Returns negative decimal fraction (e.g. -0.057191 for 2x price move => -5.72% vs 50/50 HODL).
 */
export function computeFullRangeIL(priceRatio) {
  const k = Number(priceRatio);
  if (!Number.isFinite(k) || k <= 0) {
    throw new Error("priceRatio must be a positive finite number.");
  }
  return (2 * Math.sqrt(k)) / (1 + k) - 1;
}

/**
 * Exact Concentrated Liquidity (CLMM / Orca Whirlpool / Meteora DLMM uniform range) Impermanent Loss
 * and Capital Efficiency Multiplier for entry price P0 in (Pa, Pb) evaluated at terminal price P1.
 */
export function computeConcentratedIL({ entryPrice, currentPrice, lowerPrice, upperPrice }) {
  const p0 = Number(entryPrice);
  const p1 = Number(currentPrice);
  const pa = Number(lowerPrice);
  const pb = Number(upperPrice);

  if (![p0, p1, pa, pb].every((v) => Number.isFinite(v) && v > 0)) {
    throw new Error("Prices must be positive finite numbers.");
  }
  if (!(pa < p0 && p0 < pb)) {
    throw new Error("Concentrated range requires lowerPrice < entryPrice < upperPrice.");
  }

  const sqrtP0 = Math.sqrt(p0);
  const sqrtP1 = Math.sqrt(p1);
  const sqrtPa = Math.sqrt(pa);
  const sqrtPb = Math.sqrt(pb);

  // Unit liquidity L = 1 initial token holdings at P0
  const x0 = 1 / sqrtP0 - 1 / sqrtPb;
  const y0 = sqrtP0 - sqrtPa;
  const initialValue = x0 * p0 + y0;
  const hodlValue = x0 * p1 + y0;

  let lpValue;
  let inRange = false;
  let regime = "IN_RANGE";

  if (p1 <= pa) {
    const xAtLower = 1 / sqrtPa - 1 / sqrtPb;
    lpValue = xAtLower * p1;
    regime = "BELOW_LOWER_100PCT_BASE";
  } else if (p1 >= pb) {
    const yAtUpper = sqrtPb - sqrtPa;
    lpValue = yAtUpper;
    regime = "ABOVE_UPPER_100PCT_QUOTE";
  } else {
    lpValue = 2 * sqrtP1 - p1 / sqrtPb - sqrtPa;
    inRange = true;
  }

  const ilFraction = lpValue / hodlValue - 1;
  const hodlReturnFraction = hodlValue / initialValue - 1;
  const lpPriceOnlyReturnFraction = lpValue / initialValue - 1;

  // Capital efficiency multiplier vs full-range constant product at entry P0
  const rawConcentrationFactor = (2 * sqrtP0) / initialValue;
  const concentrationFactor = Math.min(25, Math.max(1, rawConcentrationFactor));

  return {
    inRange,
    regime,
    ilFraction,
    ilPct: round(ilFraction * 100, 4),
    hodlReturnPct: round(hodlReturnFraction * 100, 4),
    lpPriceOnlyReturnPct: round(lpPriceOnlyReturnFraction * 100, 4),
    concentrationFactor: round(concentrationFactor, 3),
    baseWeightAtEntryPct: round(((x0 * p0) / initialValue) * 100, 2),
    quoteWeightAtEntryPct: round((y0 / initialValue) * 100, 2)
  };
}

/**
 * Historical Survivorship-Free Pool LP Backtester (Raydium / Orca Whirlpool / Meteora DLMM).
 * Combines CoinGecko Onchain Pool `volume_usd.h24`, `reserve_in_usd`, and historical OHLCV volatility
 * with explicit, transparent fee + slippage + active-liquidity competition assumptions.
 */
export function backtestPoolLp({
  pool,
  rawOhlcvList,
  capitalUsd = 10000,
  rangeWidthPct = 15,
  horizonDays = 14,
  entryExitSlippageBps = 8,
  activeLiquidityShareDiscount = 0.42,
  candleIntervalSec = 3600
}) {
  const cap = Math.max(100, Number(capitalUsd || 10000));
  const widthPct = Math.min(90, Math.max(2, Number(rangeWidthPct || 15)));
  const days = Math.min(90, Math.max(1, Number(horizonDays || 14)));
  const slipBps = Math.max(0, Number(entryExitSlippageBps ?? 8));
  const competitionFactor = Math.min(1, Math.max(0.1, Number(activeLiquidityShareDiscount ?? 0.42)));

  const reserveUsd = Math.max(1, Number(pool.reserveUsd || 1));
  const volume24hUsd = Math.max(0, Number(pool.volume24hUsd || 0));
  const feeTierBps = Math.max(1, Number(pool.feeTierBps || 25));
  const isInactivePool = Boolean(pool.isInactive);

  const survivorship = normalizeSurvivorshipOhlcv(rawOhlcvList, {
    intervalSec: candleIntervalSec,
    referenceEndTs: optionsEndTs(rawOhlcvList, pool.referenceEndTs)
  });

  const candles = survivorship.candles;
  const entryPrice = candles.length > 0 ? candles[0].open : Number(pool.basePriceUsd || 100);
  const terminalPrice = candles.length > 0 ? candles[candles.length - 1].close : entryPrice;
  const lowerPrice = entryPrice * (1 - widthPct / 100);
  const upperPrice = entryPrice * (1 + widthPct / 100);

  // Realized log-return volatility & survivorship-aware active in-range ratio
  // Synthetic zero-volume drought candles count as 0 fee-earning bars!
  let activeFeeBars = 0;
  let priceInBoundsBars = 0;
  let rangeBreaches = 0;
  let prevInBounds = true;
  const logReturns = [];

  for (let i = 0; i < candles.length; i++) {
    const c = candles[i];
    const inBounds = c.close >= lowerPrice && c.close <= upperPrice;
    if (inBounds) {
      priceInBoundsBars++;
      if (!c.syntheticGap && c.volume > 0 && !isInactivePool) {
        activeFeeBars++;
      }
    }
    if (i > 0) {
      if (prevInBounds && !inBounds) rangeBreaches++;
      if (candles[i - 1].close > 0 && c.close > 0) {
        logReturns.push(Math.log(c.close / candles[i - 1].close));
      }
    }
    prevInBounds = inBounds;
  }

  const totalBars = Math.max(1, candles.length);
  const priceInRangeRatio = priceInBoundsBars / totalBars;
  const effectiveFeeActiveRatio = isInactivePool ? 0 : activeFeeBars / totalBars;

  const periodsPerYear = (365 * 86400) / candleIntervalSec;
  const realizedVolAnnualPct = computeAnnualizedVolPct(logReturns, periodsPerYear);

  // Full-range vs concentrated IL at historical terminal/entry price ratio
  const priceRatio = terminalPrice / entryPrice;
  const fullRangeIlFraction = computeFullRangeIL(priceRatio);
  const clmm = computeConcentratedIL({
    entryPrice,
    currentPrice: terminalPrice,
    lowerPrice,
    upperPrice
  });

  // Base full-range daily fee rate = (24h Volume * FeeTier) / TVL, penalized by liquidity continuity
  const rawDailyFeeRate = (volume24hUsd * (feeTierBps / 10000)) / reserveUsd;
  const survivorshipAdjustedDailyFeeRate = isInactivePool
    ? 0
    : rawDailyFeeRate * survivorship.liquidityContinuityRatio;

  const fullRangeBaseFeeAprPct = survivorshipAdjustedDailyFeeRate * 365 * 100;
  const fullRangeGrossFeesUsd = cap * survivorshipAdjustedDailyFeeRate * days;

  // Concentrated fee rate scales by concentrationFactor * competitionFactor * effectiveFeeActiveRatio
  const effectiveConcentrationMultiplier = clmm.concentrationFactor * competitionFactor;
  const concentratedDailyFeeRate =
    survivorshipAdjustedDailyFeeRate * effectiveConcentrationMultiplier * effectiveFeeActiveRatio;
  const concentratedNetFeeAprPct = concentratedDailyFeeRate * 365 * 100;
  const concentratedGrossFeesUsd = cap * concentratedDailyFeeRate * days;

  // Explicit Execution & Rebalance Drag: entry swap (~50% of capital) + rebalance swaps per range breach + exit
  const estimatedRebalances = Math.min(6, rangeBreaches);
  const fullRangeFrictionBps = (slipBps + feeTierBps * 0.5); // initial 50% token leg alignment + exit
  const concentratedFrictionBps =
    fullRangeFrictionBps + estimatedRebalances * (slipBps + feeTierBps);

  const fullRangeFrictionUsd = cap * (fullRangeFrictionBps / 10000);
  const concentratedFrictionUsd = cap * (concentratedFrictionBps / 10000);

  const fullRangeIlUsd = cap * fullRangeIlFraction;
  const concentratedIlUsd = cap * clmm.ilFraction;

  const fullRangeNetVsHodlUsd = fullRangeGrossFeesUsd + fullRangeIlUsd - fullRangeFrictionUsd;
  const concentratedNetVsHodlUsd = concentratedGrossFeesUsd + concentratedIlUsd - concentratedFrictionUsd;

  // Build payoff curve across price ratios 0.60x -> 1.50x for interactive visualization
  const payoffCurve = [];
  for (let mult = 0.6; mult <= 1.5001; mult += 0.05) {
    const simPrice = entryPrice * mult;
    const frIlPct = computeFullRangeIL(mult) * 100;
    const clSim = computeConcentratedIL({
      entryPrice,
      currentPrice: simPrice,
      lowerPrice,
      upperPrice
    });
    const frNetPct = ((fullRangeGrossFeesUsd - fullRangeFrictionUsd) / cap) * 100 + frIlPct;
    const clNetPct = ((concentratedGrossFeesUsd - concentratedFrictionUsd) / cap) * 100 + clSim.ilPct;
    payoffCurve.push({
      priceRatio: round(mult, 2),
      simulatedPriceUsd: round(simPrice, 4),
      concentratedIlPct: round(clSim.ilPct, 2),
      fullRangeIlPct: round(frIlPct, 2),
      concentratedNetVsHodlPct: round(clNetPct, 2),
      fullRangeNetVsHodlPct: round(frNetPct, 2)
    });
  }

  return {
    poolAddress: pool.address,
    poolName: pool.name,
    dexId: pool.dexId,
    dexLabel: pool.dexLabel,
    isInactive: isInactivePool,
    survivorshipStatus: isInactivePool
      ? "INACTIVE_MIGRATED_POOL"
      : survivorship.isStaleTerminal
      ? "SPARSE_LIQUIDITY_WARNING"
      : "ACTIVE_CONTINUOUS",
    marketSnapshot: {
      reserveUsd: round(reserveUsd, 2),
      volume24hUsd: round(volume24hUsd, 2),
      volumeToTvlRatio: round(volume24hUsd / reserveUsd, 3),
      entryPriceUsd: round(entryPrice, 4),
      terminalPriceUsd: round(terminalPrice, 4),
      lowerRangeUsd: round(lowerPrice, 4),
      upperRangeUsd: round(upperPrice, 4),
      realizedVolatilityAnnualPct: realizedVolAnnualPct,
      priceInRangePct: round(priceInRangeRatio * 100, 1),
      feeEarningActivePct: round(effectiveFeeActiveRatio * 100, 1),
      liquidityContinuityPct: round(survivorship.liquidityContinuityRatio * 100, 1),
      rangeBreachCount: rangeBreaches
    },
    fullRange: {
      baseFeeAprPct: round(fullRangeBaseFeeAprPct, 2),
      grossFeesUsd: round(fullRangeGrossFeesUsd, 2),
      impermanentLossPct: round(fullRangeIlFraction * 100, 3),
      impermanentLossUsd: round(fullRangeIlUsd, 2),
      frictionCostUsd: round(fullRangeFrictionUsd, 2),
      netVsHodlUsd: round(fullRangeNetVsHodlUsd, 2),
      netVsHodlPct: round((fullRangeNetVsHodlUsd / cap) * 100, 3)
    },
    concentrated: {
      rangeWidthPct: widthPct,
      concentrationFactor: clmm.concentrationFactor,
      effectiveFeeMultiplier: round(effectiveConcentrationMultiplier, 2),
      projectedFeeAprPct: round(concentratedNetFeeAprPct, 2),
      grossFeesUsd: round(concentratedGrossFeesUsd, 2),
      impermanentLossPct: round(clmm.ilPct, 3),
      impermanentLossUsd: round(concentratedIlUsd, 2),
      frictionCostUsd: round(concentratedFrictionUsd, 2),
      netVsHodlUsd: round(concentratedNetVsHodlUsd, 2),
      netVsHodlPct: round((concentratedNetVsHodlUsd / cap) * 100, 3),
      regimeAtTerminal: clmm.regime
    },
    assumptions: {
      capitalUsd: cap,
      horizonDays: days,
      poolFeeTierBps: feeTierBps,
      assumedEntryExitSlippageBps: slipBps,
      activeLiquidityCompetitionFactor: competitionFactor,
      estimatedRebalanceCount: estimatedRebalances,
      totalConcentratedFrictionBps: round(concentratedFrictionBps, 2),
      candleIntervalMinutes: Math.round(candleIntervalSec / 60),
      emptyIntervalTreatment: "Zero-volume synthetic bars earn 0% LP fees (survivorship-adjusted)"
    },
    payoffCurve
  };
}

/**
 * Evaluates Solana Tokenized RWAs (USDY, SGOVx, TSLAx, NVDAx, SPYx) & CoinGecko Perp Funding/Basis Divergence.
 */
export function evaluateRwaAndBasisMonitor({ rwaAssets = [], perpTickers = [], notionalUsd = 25000 }) {
  const notional = Math.max(100, Number(notionalUsd || 25000));

  const evaluatedRwas = rwaAssets.map((item) => {
    const dexPrice = Number(item.dexPoolPriceUsd);
    const navRef = Number(item.referenceNavUsd);
    const reserveUsd = Math.max(1, Number(item.reserveUsd || 1));
    const feeBps = Number(item.poolFeeBps ?? 10);
    const spreadBps = navRef > 0 ? ((dexPrice - navRef) / navRef) * 10000 : 0;
    // CLMM/DLMM active-tick depth factor (3.0x vs 1.0x standard AMM) swap price impact approximation
    const isClmm = /whirlpool|dlmm|clmm/i.test(String(item.dexName || ''));
    const effectiveDepthUsd = reserveUsd * (isClmm ? 3.0 : 1.0);
    const estPriceImpactBps = (notional / effectiveDepthUsd) * 10000;
    const actionableArbBps = Math.abs(spreadBps) - feeBps - estPriceImpactBps;

    let riskBadge = "PARITY_LOCKED";
    let severity = "LOW";
    if (reserveUsd < 350000 || estPriceImpactBps > 75) {
      riskBadge = "THIN_DEX_LIQUIDITY_ALERT";
      severity = "HIGH";
    } else if (Math.abs(spreadBps) > 45 && item.marketHoursStatus !== "24_7_ACCRUAL") {
      riskBadge = "OFF_HOURS_NAV_DISLOCATION";
      severity = "MEDIUM";
    } else if (Math.abs(spreadBps) > 25) {
      riskBadge = "ELEVATED_PEG_SPREAD";
      severity = "MEDIUM";
    }

    return {
      symbol: item.symbol,
      name: item.name,
      category: item.category,
      issuer: item.issuer,
      mintAddress: item.mintAddress,
      poolAddress: item.poolAddress,
      dexName: item.dexName,
      dexPoolPriceUsd: round(dexPrice, 4),
      referenceNavUsd: round(navRef, 4),
      dislocationBps: round(spreadBps, 2),
      reserveUsd: round(reserveUsd, 2),
      volume24hUsd: round(Number(item.volume24hUsd || 0), 2),
      poolFeeBps: feeBps,
      estImpactAtNotionalBps: round(estPriceImpactBps, 2),
      netExecutableArbBps: round(actionableArbBps, 2),
      marketHoursStatus: item.marketHoursStatus || "US_EQUITY_SESSION",
      apyPct: item.apyPct != null ? round(Number(item.apyPct), 2) : null,
      riskBadge,
      severity
    };
  });

  const evaluatedPerps = perpTickers.map((t) => {
    const mark = Number(t.perpPriceUsd);
    const index = Number(t.indexPriceUsd);
    const basisBps = index > 0 ? ((mark - index) / index) * 10000 : Number(t.basisBps || 0);
    // CoinGecko `funding_rate` is percentage per funding interval (typically 8h = 3x/day, or 1h = 24x/day)
    const intervalsPerDay = Number(t.fundingIntervalsPerDay || 3);
    const fundingRatePct = Number(t.fundingRatePct || 0);
    const annualizedFundingAprPct = fundingRatePct * intervalsPerDay * 365;
    const roundTripLegCostBps = Number(t.solanaSpotDexFeeBps ?? 4) * 2 + Number(t.perpTakerFeeBps ?? 5) * 2 + 6;
    const annualizedFrictionPct = (roundTripLegCostBps / 10000) * (365 / 30) * 100; // 30-day hold amortization
    const netCarryAprPct = annualizedFundingAprPct - annualizedFrictionPct;
    const projected30dCarryUsd = notional * (netCarryAprPct / 100) * (30 / 365);

    let riskBadge = "NORMAL_CARRY";
    let severity = "LOW";
    if (annualizedFundingAprPct < -8 || basisBps < -25) {
      riskBadge = "NEGATIVE_CARRY_BACKWARDATION";
      severity = "HIGH";
    } else if (annualizedFundingAprPct > 42 || basisBps > 45) {
      riskBadge = "CROWDED_LONG_SQUEEZE_RISK";
      severity = "HIGH";
    } else if (annualizedFundingAprPct > 20 || Math.abs(basisBps) > 20) {
      riskBadge = "ELEVATED_BASIS_DIVERGENCE";
      severity = "MEDIUM";
    }

    return {
      symbol: t.symbol,
      underlyingSymbol: t.underlyingSymbol,
      coinId: t.coinId,
      market: t.market,
      perpPriceUsd: round(mark, 4),
      indexPriceUsd: round(index, 4),
      basisBps: round(basisBps, 2),
      fundingRatePct: round(fundingRatePct, 4),
      fundingIntervalHours: Math.round(24 / intervalsPerDay),
      annualizedFundingAprPct: round(annualizedFundingAprPct, 2),
      assumed30dRoundTripCostBps: round(roundTripLegCostBps, 2),
      net30dAmortizedCarryAprPct: round(netCarryAprPct, 2),
      projected30dNetCarryUsd: round(projected30dCarryUsd, 2),
      openInterestUsd: round(Number(t.openInterestUsd || 0), 2),
      volume24hUsd: round(Number(t.volume24hUsd || 0), 2),
      riskBadge,
      severity
    };
  });

  return {
    notionalUsd: notional,
    rwaCount: evaluatedRwas.length,
    perpCount: evaluatedPerps.length,
    highRiskAlerts:
      evaluatedRwas.filter((r) => r.severity === "HIGH").length +
      evaluatedPerps.filter((p) => p.severity === "HIGH").length,
    rwas: evaluatedRwas,
    perps: evaluatedPerps
  };
}

function computeAnnualizedVolPct(logReturns, periodsPerYear) {
  if (!Array.isArray(logReturns) || logReturns.length < 2) return 0;
  const mean = logReturns.reduce((acc, v) => acc + v, 0) / logReturns.length;
  const variance =
    logReturns.reduce((acc, v) => acc + (v - mean) ** 2, 0) / (logReturns.length - 1);
  return round(Math.sqrt(variance * periodsPerYear) * 100, 2);
}

function optionsEndTs(rawList, explicitEndTs) {
  if (explicitEndTs) return Number(explicitEndTs);
  if (!Array.isArray(rawList) || rawList.length === 0) return null;
  let maxTs = 0;
  for (const r of rawList) {
    if (Array.isArray(r) && Number(r[0]) > maxTs) maxTs = Number(r[0]);
  }
  return maxTs || null;
}

function shortMint(mint) {
  return typeof mint === "string" && mint.length > 8
    ? `${mint.slice(0, 4)}..${mint.slice(-4)}`
    : "SPL";
}

export function round(val, digits = 4) {
  const factor = 10 ** digits;
  return Math.round((Number(val) + Number.EPSILON) * factor) / factor;
}
