/**
 * SolGecko Sentinel — Cloudflare Worker Entrypoint (`sol-gecko-sentinel`)
 * Serves:
 *   GET /                    -> Interactive Dark-Mode Solana Quantitative Terminal UI
 *   GET /api/health          -> Runtime status, tier, offline/live mode & CoinGecko attribution
 *   GET /api/pools           -> Solana DEX pools for token (/onchain/networks/solana/tokens/{mint}/pools)
 *   GET /api/lp-backtest     -> Raydium / Orca / Meteora Fee-vs-IL Survivorship-Free Backtester
 *   GET /api/execution-audit -> Wallet / Tx Signature Swap Shortfall & Hidden Slippage Auditor
 *   GET /api/rwa-basis       -> Solana Tokenized RWA NAV Dislocation & CoinGecko Perp Basis Monitor
 */

import { COINGECKO_ATTRIBUTION } from "./math.js";
import {
  getRwaAndBasisReport,
  getSolanaPoolsForToken,
  resolveRuntimeConfig,
  runExecutionAudit,
  runLpBacktestForToken
} from "./providers.js";
import { renderTerminalHtml } from "./ui.js";

const CORS_HEADERS = Object.freeze({
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "Content-Type, Accept"
});

function jsonResponse(payload, status = 200) {
  return new Response(JSON.stringify(payload, null, 2), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
      ...CORS_HEADERS
    }
  });
}

function buildHealthPayload(env = {}) {
  const cfg = resolveRuntimeConfig(env);
  return {
    ok: true,
    service: "sol-gecko-sentinel",
    version: "1.0.0",
    dataMode: cfg.isOffline ? "DEMO_SNAPSHOT" : "LIVE_WITH_SNAPSHOT_FALLBACK",
    coingeckoTier: cfg.tier,
    hasApiKeyConfigured: cfg.hasApiKey,
    solanaRpcConfigured: Boolean(cfg.solanaRpcUrl),
    routes: [
      "GET /",
      "GET /api/health",
      "GET /api/pools?token=SOL&includeInactive=true",
      "GET /api/lp-backtest?token=SOL&capital=10000&rangePct=15&horizonDays=14&slippageBps=8",
      "GET /api/execution-audit?target=<solana_wallet_or_tx_signature>",
      "GET /api/rwa-basis?notional=25000"
    ],
    attribution: COINGECKO_ATTRIBUTION
  };
}

export default {
  async fetch(request, env = {}, _ctx = {}) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const pathname = url.pathname.replace(/\/+$/, "") || "/";

    if (request.method !== "GET" && request.method !== "HEAD") {
      return jsonResponse({ ok: false, error: "Method not allowed. Use GET." }, 405);
    }

    if (pathname === "/api/health") {
      return jsonResponse(buildHealthPayload(env), 200);
    }

    if (pathname === "/api/pools") {
      const token = url.searchParams.get("token") || "SOL";
      const includeInactive = url.searchParams.get("includeInactive") ?? "true";
      const result = await getSolanaPoolsForToken(token, { includeInactive }, env);
      return jsonResponse(result, result.ok ? 200 : result.status || 400);
    }

    if (pathname === "/api/lp-backtest") {
      const result = await runLpBacktestForToken(
        {
          token: url.searchParams.get("token") || "SOL",
          capital: url.searchParams.get("capital") || "10000",
          rangePct: url.searchParams.get("rangePct") || "15",
          horizonDays: url.searchParams.get("horizonDays") || "14",
          slippageBps: url.searchParams.get("slippageBps") || "8",
          includeInactive: url.searchParams.get("includeInactive") ?? "true"
        },
        env
      );
      return jsonResponse(result, result.ok ? 200 : result.status || 400);
    }

    if (pathname === "/api/execution-audit") {
      const result = await runExecutionAudit(
        {
          target: url.searchParams.get("target") || "",
          pool: url.searchParams.get("pool") || ""
        },
        env
      );
      return jsonResponse(result, result.ok ? 200 : result.status || 400);
    }

    if (pathname === "/api/rwa-basis") {
      const result = await getRwaAndBasisReport(
        { notional: url.searchParams.get("notional") || "25000" },
        env
      );
      return jsonResponse(result, 200);
    }

    if (pathname === "/") {
      const [execution, lp, rwa] = await Promise.all([
        runExecutionAudit({ target: "demo" }, env),
        runLpBacktestForToken({ token: "SOL", capital: 10000, rangePct: 15, horizonDays: 14, slippageBps: 8, includeInactive: true }, env),
        getRwaAndBasisReport({ notional: 25000 }, env)
      ]);
      const health = buildHealthPayload(env);
      const html = renderTerminalHtml({ health, execution, lp, rwa });
      return new Response(html, {
        status: 200,
        headers: {
          "content-type": "text/html; charset=utf-8",
          "cache-control": "no-store",
          ...CORS_HEADERS
        }
      });
    }

    return jsonResponse(
      {
        ok: false,
        error: `Route '${pathname}' not found.`,
        attribution: COINGECKO_ATTRIBUTION
      },
      404
    );
  }
};
