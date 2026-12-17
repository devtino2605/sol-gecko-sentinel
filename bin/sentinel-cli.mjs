#!/usr/bin/env node
/**
 * SolGecko Sentinel — Quantitative Terminal CLI (`solgecko-sentinel`)
 * Usage:
 *   node bin/sentinel-cli.mjs audit [--target <wallet_or_tx_sig>] [--pool <pool_addr>] [--json]
 *   node bin/sentinel-cli.mjs lp [--token SOL|JUP|JLP|<mint>] [--capital 10000] [--range-pct 15] [--days 14] [--slippage-bps 8] [--no-inactive] [--json]
 *   node bin/sentinel-cli.mjs rwa [--notional 25000] [--json]
 *   node bin/sentinel-cli.mjs health [--json]
 */

import { COINGECKO_ATTRIBUTION } from "../src/math.js";
import {
  getRwaAndBasisReport,
  resolveRuntimeConfig,
  runExecutionAudit,
  runLpBacktestForToken
} from "../src/providers.js";

function parseArgs(argv) {
  const args = argv.slice(2);
  const command = (args[0] && !args[0].startsWith("-") ? args.shift() : "help").toLowerCase();
  const flags = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (!next || next.startsWith("-")) {
        flags[key] = true;
      } else {
        flags[key] = next;
        i++;
      }
    }
  }
  return { command, flags };
}

function pad(str, len, alignRight = false) {
  const s = String(str ?? "");
  if (s.length >= len) return s.slice(0, len);
  const spaces = " ".repeat(len - s.length);
  return alignRight ? spaces + s : s + spaces;
}

function printBanner(title, dataMode, asOf) {
  console.log("═".repeat(96));
  console.log(`  SOLGECKO SENTINEL :: ${title}`);
  console.log(`  Mode: ${dataMode} | As Of: ${asOf}`);
  console.log("═".repeat(96));
}

function printAttributionFooter() {
  console.log("─".repeat(96));
  console.log(`  ${COINGECKO_ATTRIBUTION.text} — ${COINGECKO_ATTRIBUTION.url}`);
  console.log("═".repeat(96));
}

async function main() {
  const { command, flags } = parseArgs(process.argv);
  const env = { ...process.env };
  if (flags.offline) env.SOLGECKO_OFFLINE = "1";

  if (command === "help" || flags.help) {
    console.log(`SolGecko Sentinel CLI — Survivorship-Free Solana DEX Execution & LP Risk Engine

Commands:
  audit   Audit Solana wallet or transaction signature swap execution shortfall vs CoinGecko 1m OHLCV
          Options: --target <base58_wallet_or_sig> [--pool <pool_base58>] [--offline] [--json]
  lp      Compare Raydium / Orca / Meteora pools & backtest Concentrated vs Full-Range Fee-vs-IL
          Options: --token <SOL|JUP|JLP|mint> --capital 10000 --range-pct 15 --days 14 --slippage-bps 8 [--no-inactive] [--offline] [--json]
  rwa     Monitor Solana Tokenized RWAs (USDY, SGOVx, TSLAx, NVDAx, SPYx) & Perp Funding/Basis
          Options: --notional 25000 [--offline] [--json]
  health  Display runtime configuration & CoinGecko API attribution metadata
`);
    return;
  }

  if (command === "health") {
    const cfg = resolveRuntimeConfig(env);
    const payload = {
      ok: true,
      service: "sol-gecko-sentinel-cli",
      version: "1.0.0",
      dataMode: cfg.isOffline ? "DEMO_SNAPSHOT" : "LIVE_WITH_SNAPSHOT_FALLBACK",
      coingeckoTier: cfg.tier,
      hasApiKeyConfigured: cfg.hasApiKey,
      solanaRpcUrl: cfg.solanaRpcUrl,
      attribution: COINGECKO_ATTRIBUTION
    };
    if (flags.json) {
      console.log(JSON.stringify(payload, null, 2));
      return;
    }
    printBanner("RUNTIME HEALTH", payload.dataMode, new Date().toISOString());
    console.log(`  CoinGecko Tier      : ${payload.coingeckoTier}`);
    console.log(`  CG_API_KEY Present  : ${payload.hasApiKeyConfigured} (never hardcoded)`);
    console.log(`  Solana RPC Endpoint : ${payload.solanaRpcUrl}`);
    printAttributionFooter();
    return;
  }

  if (command === "audit") {
    const res = await runExecutionAudit(
      { target: flags.target || "demo", pool: flags.pool || "" },
      env
    );
    if (!res.ok) {
      console.error(`Error: ${res.error}`);
      process.exitCode = 1;
      return;
    }
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    printBanner("MODULE A — SOLANA SWAP EXECUTION & HIDDEN SLIPPAGE AUDIT", res.dataMode, res.asOf);
    console.log(`  Target (${res.targetKind}) : ${res.target}`);
    console.log(`  Scenario          : ${res.scenarioLabel}`);
    console.log(`  Audited Volume    : $${res.summary.totalVolumeUsd.toLocaleString("en-US", { minimumFractionDigits: 2 })} across ${res.summary.fillCount} fills`);
    console.log(`  VWAP Shortfall    : ${res.summary.volumeWeightedShortfallBps.toFixed(2)} bps ($${res.summary.netShortfallUsd.toFixed(2)})`);
    console.log(`  Hidden Slippage   : ${res.summary.volumeWeightedHiddenSlippageBps.toFixed(2)} bps ($${res.summary.hiddenSlippageUsd.toFixed(2)}) | MEV Alerts: ${res.summary.mevSandwichAlerts}`);
    console.log(`  OHLCV Continuity  : ${(res.survivorship.liquidityContinuityRatio * 100).toFixed(1)}% (${res.survivorship.syntheticZeroVolumeBars} synthetic drought bars)`);
    console.log("─".repeat(96));
    console.log(
      "  " +
        [
          pad("DEX Venue", 23),
          pad("Side", 5),
          pad("Notional($)", 12, true),
          pad("Exec($)", 11, true),
          pad("1m TWAP($)", 11, true),
          pad("Shortfall", 12, true),
          pad("Grade", 16)
        ].join(" ")
    );
    for (const f of res.fills) {
      console.log(
        "  " +
          [
            pad(f.dexName, 23),
            pad(f.side, 5),
            pad(f.quoteAmountUsd.toFixed(2), 12, true),
            pad(f.executedPriceUsd.toFixed(4), 11, true),
            pad(f.candleTwapUsd.toFixed(4), 11, true),
            pad(`${f.shortfallBps >= 0 ? "+" : ""}${f.shortfallBps.toFixed(2)} bps`, 12, true),
            pad(f.qualityGrade, 16)
          ].join(" ")
      );
    }
    printAttributionFooter();
    return;
  }

  if (command === "lp") {
    const res = await runLpBacktestForToken(
      {
        token: flags.token || "SOL",
        capital: flags.capital || 10000,
        rangePct: flags["range-pct"] || flags.rangePct || 15,
        horizonDays: flags.days || 14,
        slippageBps: flags["slippage-bps"] || 8,
        includeInactive: !flags["no-inactive"]
      },
      env
    );
    if (!res.ok) {
      console.error(`Error: ${res.error}`);
      process.exitCode = 1;
      return;
    }
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    printBanner("MODULE B — RAYDIUM / ORCA / METEORA LP FEE-VS-IL BACKTESTER", res.dataMode, res.asOf);
    const a = res.pools[0]?.assumptions;
    if (a) {
      console.log(
        `  Explicit Assumptions: Capital=$${a.capitalUsd} | Horizon=${a.horizonDays}D | Range=±${res.query.rangeWidthPct}% | Entry/Exit Slip=${a.assumedEntryExitSlippageBps}bps | CLMM Competition=${a.activeLiquidityCompetitionFactor}x`
      );
    }
    console.log("─".repeat(96));
    console.log(
      "  " +
        [
          pad("Pool / DEX", 29),
          pad("Fee/Slip", 10, true),
          pad("Active%", 8, true),
          pad("CLMM APR", 10, true),
          pad("Hist. IL", 10, true),
          pad("Net vs HODL", 13, true),
          pad("Status", 12)
        ].join(" ")
    );
    for (const p of res.pools) {
      console.log(
        "  " +
          [
            pad(p.poolName, 29),
            pad(`${p.assumptions.poolFeeTierBps}/${p.assumptions.assumedEntryExitSlippageBps}bp`, 10, true),
            pad(`${p.marketSnapshot.feeEarningActivePct.toFixed(1)}%`, 8, true),
            pad(`${p.concentrated.projectedFeeAprPct.toFixed(1)}%`, 10, true),
            pad(`${p.concentrated.impermanentLossPct.toFixed(2)}%`, 10, true),
            pad(`$${p.concentrated.netVsHodlUsd.toFixed(2)}`, 13, true),
            pad(p.isInactive ? "MIGRATED_TRAP" : "ACTIVE", 12)
          ].join(" ")
      );
    }
    printAttributionFooter();
    return;
  }

  if (command === "rwa") {
    const res = await getRwaAndBasisReport({ notional: flags.notional || 25000 }, env);
    if (flags.json) {
      console.log(JSON.stringify(res, null, 2));
      return;
    }
    printBanner("MODULE C — SOLANA RWA PARITY & PERP BASIS MONITOR", res.dataMode, res.asOf);
    console.log(`  Simulated Notional: $${res.notionalUsd.toLocaleString("en-US")} | High-Severity Alerts: ${res.highRiskAlerts}`);
    console.log("─".repeat(96));
    console.log("  [Solana Tokenized RWAs & xStocks]");
    for (const r of res.rwas) {
      console.log(
        `    ${pad(r.symbol, 7)} DEX $${pad(r.dexPoolPriceUsd.toFixed(4), 9, true)} vs NAV $${pad(r.referenceNavUsd.toFixed(4), 9, true)} | Spread ${pad((r.dislocationBps >= 0 ? "+" : "") + r.dislocationBps.toFixed(2) + "bps", 10, true)} | Impact ${pad(r.estImpactAtNotionalBps.toFixed(1) + "bps", 9, true)} | ${r.riskBadge}`
      );
    }
    console.log("  [CoinGecko Derivatives Solana Perp Funding & Basis]");
    for (const p of res.perps) {
      console.log(
        `    ${pad(p.symbol, 9)} Mark $${pad(p.perpPriceUsd.toFixed(4), 9, true)} vs Idx $${pad(p.indexPriceUsd.toFixed(4), 9, true)} | Basis ${pad((p.basisBps >= 0 ? "+" : "") + p.basisBps.toFixed(2) + "bps", 10, true)} | Net 30D Carry ${pad(p.net30dAmortizedCarryAprPct.toFixed(2) + "%", 8, true)} | ${p.riskBadge}`
      );
    }
    printAttributionFooter();
    return;
  }

  console.error(`Unknown command '${command}'. Run with --help for usage.`);
  process.exitCode = 1;
}

main();
