/**
 * SolGecko Sentinel — Self-Contained Dark-Mode Quantitative Terminal Web UI
 * Zero external CDN dependencies (renders 100% offline or live on Cloudflare Workers in <150ms),
 * featuring high-DPI HTML5 Canvas candlestick + fill shortfall charts, CLMM IL payoff curves,
 * 1-click Phantom/Solflare (`window.solana` / `window.solflare`) connect, and mandatory CoinGecko attribution.
 */

export function renderTerminalHtml(bootstrapPayload) {
  const safeJson = JSON.stringify(bootstrapPayload).replace(/</g, "\\u003c");

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SolGecko Sentinel — Survivorship-Free Solana DEX Execution &amp; LP Risk Engine</title>
  <style>
    :root {
      --bg-0: #060a11;
      --bg-1: #0b121e;
      --bg-2: #101a2b;
      --bg-3: #162338;
      --border: #1e2f4a;
      --border-hi: #2d466c;
      --text-0: #f1f5f9;
      --text-1: #cbd5e1;
      --text-2: #8ca0ba;
      --cg-lime: #65d61a;
      --sol-cyan: #14f195;
      --sky: #38bdf8;
      --amber: #f59e0b;
      --rose: #f43f5e;
      --violet: #a78bfa;
      --mono: "JetBrains Mono", "SFMono-Regular", Menlo, Monaco, Consolas, monospace;
      --sans: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      width: 100%;
      min-height: 100vh;
      background: radial-gradient(circle at 14% 0%, #102038 0%, var(--bg-0) 52%);
      color: var(--text-0);
      font-family: var(--sans);
      font-size: 12.5px;
      line-height: 1.4;
      overflow-x: hidden;
    }
    a { color: var(--sky); text-decoration: none; }
    a:hover { text-decoration: underline; }
    .num { font-family: var(--mono); font-variant-numeric: tabular-nums; }

    /* Shell layout engineered for zero-overflow 1280x800 terminal clarity */
    .app-shell {
      display: flex;
      flex-direction: column;
      min-height: 100vh;
      max-width: 1440px;
      margin: 0 auto;
    }
    .topbar {
      height: 52px;
      padding: 0 16px;
      background: rgba(11, 18, 30, 0.94);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    .brand {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
    }
    .brand-mark {
      width: 30px;
      height: 30px;
      border-radius: 7px;
      background: linear-gradient(135deg, rgba(20,241,149,0.2), rgba(101,214,26,0.22));
      border: 1px solid rgba(20, 241, 149, 0.55);
      display: grid;
      place-items: center;
      flex-shrink: 0;
    }
    .brand-title {
      font-size: 14px;
      font-weight: 700;
      letter-spacing: -0.01em;
      color: var(--text-0);
      white-space: nowrap;
    }
    .brand-sub {
      font-size: 11px;
      color: var(--text-2);
      white-space: nowrap;
    }
    .topbar-right {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-shrink: 0;
    }
    .mode-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 4px 9px;
      border-radius: 999px;
      font-family: var(--mono);
      font-size: 10.5px;
      font-weight: 600;
      border: 1px solid var(--border-hi);
      background: var(--bg-2);
    }
    .mode-pill.demo {
      color: #fcd34d;
      border-color: rgba(245, 158, 11, 0.48);
      background: rgba(245, 158, 11, 0.12);
    }
    .mode-pill.live {
      color: var(--sol-cyan);
      border-color: rgba(20, 241, 149, 0.5);
      background: rgba(20, 241, 149, 0.11);
    }
    .dot {
      width: 7px;
      height: 7px;
      border-radius: 50%;
      background: currentColor;
    }
    .cg-top-badge {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 4px 9px;
      border-radius: 6px;
      font-size: 11px;
      font-weight: 600;
      color: #b7f582;
      background: rgba(101, 214, 26, 0.12);
      border: 1px solid rgba(101, 214, 26, 0.4);
      white-space: nowrap;
    }
    .btn {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      padding: 6px 11px;
      border-radius: 6px;
      font-size: 11.5px;
      font-weight: 600;
      cursor: pointer;
      border: 1px solid var(--border-hi);
      background: var(--bg-3);
      color: var(--text-0);
      transition: background 0.14s, border-color 0.14s;
      white-space: nowrap;
    }
    .btn:hover { background: #1e304d; border-color: var(--sky); }
    .btn-primary {
      background: linear-gradient(135deg, #0ea5e9, #10b981);
      border-color: rgba(20, 241, 149, 0.65);
      color: #03110c;
      font-weight: 700;
    }
    .btn-primary:hover { filter: brightness(1.07); }
    .btn-wallet {
      background: linear-gradient(135deg, rgba(167, 139, 250, 0.22), rgba(20, 241, 149, 0.18));
      border-color: rgba(167, 139, 250, 0.6);
      color: #ede9fe;
    }

    /* Navigation Tabs */
    .nav-tabs {
      height: 38px;
      padding: 0 16px;
      background: var(--bg-1);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .tab-list {
      display: flex;
      align-items: center;
      gap: 4px;
      height: 100%;
    }
    .tab-btn {
      height: 100%;
      padding: 0 13px;
      background: transparent;
      border: none;
      border-bottom: 2px solid transparent;
      color: var(--text-2);
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 7px;
      white-space: nowrap;
    }
    .tab-btn:hover { color: var(--text-0); }
    .tab-btn.active {
      color: var(--sol-cyan);
      border-bottom-color: var(--sol-cyan);
      background: rgba(20, 241, 149, 0.05);
    }
    .tab-index {
      font-family: var(--mono);
      font-size: 10px;
      padding: 1px 5px;
      border-radius: 4px;
      background: rgba(148, 163, 184, 0.14);
      color: inherit;
    }
    .nav-meta {
      font-family: var(--mono);
      font-size: 10.5px;
      color: var(--text-2);
      white-space: nowrap;
    }

    /* Main workspace */
    .workspace {
      flex: 1;
      padding: 12px 16px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .view-pane { display: none; flex-direction: column; gap: 10px; }
    .view-pane.active { display: flex; }

    /* Control toolbar */
    .control-bar {
      background: var(--bg-1);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 12px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .control-group {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px;
      flex: 1;
    }
    .field-label {
      font-size: 10.5px;
      text-transform: uppercase;
      letter-spacing: 0.04em;
      color: var(--text-2);
      font-weight: 600;
    }
    .input-text, .select-box {
      background: var(--bg-0);
      border: 1px solid var(--border-hi);
      color: var(--text-0);
      border-radius: 6px;
      padding: 5px 9px;
      font-size: 11.5px;
      font-family: var(--mono);
      outline: none;
    }
    .input-text:focus, .select-box:focus { border-color: var(--sol-cyan); }
    .input-wide { width: 240px; max-width: 100%; }
    .input-sm { width: 84px; }

    /* KPI Strip */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 9px;
    }
    .kpi-card {
      background: var(--bg-1);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 9px 11px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .kpi-label {
      font-size: 10.5px;
      color: var(--text-2);
      text-transform: uppercase;
      letter-spacing: 0.03em;
      font-weight: 600;
    }
    .kpi-val {
      font-family: var(--mono);
      font-size: 16.5px;
      font-weight: 700;
      color: var(--text-0);
    }
    .kpi-sub {
      font-size: 10.5px;
      color: var(--text-2);
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* Assumptions Banner */
    .assumptions-bar {
      background: rgba(56, 189, 248, 0.07);
      border: 1px solid rgba(56, 189, 248, 0.28);
      border-radius: 7px;
      padding: 6px 11px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      font-size: 11px;
      color: var(--text-1);
    }
    .assumption-chip {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 2px 7px;
      border-radius: 4px;
      background: rgba(15, 23, 42, 0.75);
      border: 1px solid var(--border);
      font-family: var(--mono);
      font-size: 10.5px;
    }

    /* Split Panels */
    .split-2 {
      display: grid;
      grid-template-columns: 0.80fr 1.20fr;
      gap: 10px;
      align-items: stretch;
    }
    .panel {
      background: var(--bg-1);
      border: 1px solid var(--border);
      border-radius: 8px;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }
    .panel-head {
      padding: 8px 12px;
      background: rgba(16, 26, 43, 0.75);
      border-bottom: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .panel-title {
      font-size: 12px;
      font-weight: 700;
      color: var(--text-0);
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .panel-sub {
      font-size: 10.5px;
      color: var(--text-2);
      font-family: var(--mono);
    }
    .panel-body {
      padding: 10px 12px;
      flex: 1;
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .chart-wrap {
      position: relative;
      width: 100%;
      height: 292px;
      background: #070d17;
      border: 1px solid rgba(30, 47, 74, 0.75);
      border-radius: 6px;
      overflow: hidden;
    }
    .chart-wrap canvas {
      width: 100%;
      height: 100%;
      display: block;
    }
    .chart-legend {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 10.5px;
      color: var(--text-2);
    }
    .legend-item { display: inline-flex; align-items: center; gap: 5px; }
    .swatch { width: 9px; height: 9px; border-radius: 2px; display: inline-block; }

    /* Quantitative Data Tables */
    .table-wrap {
      width: 100%;
      overflow-x: auto;
    }
    table.qtable {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.2px;
    }
    table.qtable th {
      background: #0d1626;
      color: var(--text-2);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.02em;
      font-size: 9.2px;
      padding: 6px 4.5px;
      border-bottom: 1px solid var(--border-hi);
      text-align: left;
      white-space: nowrap;
    }
    table.qtable th.r, table.qtable td.r { text-align: right; }
    table.qtable td {
      padding: 6px 4.5px;
      border-bottom: 1px solid rgba(30, 47, 74, 0.65);
      color: var(--text-1);
      vertical-align: middle;
      white-space: nowrap;
    }
    .cell-clip {
      max-width: 132px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    table.qtable tbody tr:hover { background: rgba(56, 189, 248, 0.06); }
    table.qtable tbody tr.selected-row { background: rgba(20, 241, 149, 0.08); }
    table.qtable tbody tr.inactive-row { opacity: 0.82; background: rgba(244, 63, 94, 0.05); }

    /* Status & Risk Badges */
    .badge {
      display: inline-flex;
      align-items: center;
      padding: 2px 6px;
      border-radius: 4px;
      font-family: var(--mono);
      font-size: 9.8px;
      font-weight: 700;
      letter-spacing: 0.02em;
      border: 1px solid transparent;
    }
    .b-green { color: #34d399; background: rgba(16, 185, 129, 0.14); border-color: rgba(16, 185, 129, 0.38); }
    .b-cyan { color: #38bdf8; background: rgba(56, 189, 248, 0.14); border-color: rgba(56, 189, 248, 0.38); }
    .b-amber { color: #fbbf24; background: rgba(245, 158, 11, 0.15); border-color: rgba(245, 158, 11, 0.42); }
    .b-red { color: #fb7185; background: rgba(244, 63, 94, 0.15); border-color: rgba(244, 63, 94, 0.42); }

    .pos { color: #34d399; }
    .neg { color: #fb7185; }
    .warn { color: #fbbf24; }

    /* Pill selector buttons */
    .pill-group { display: inline-flex; gap: 4px; }
    .pill-btn {
      padding: 4px 9px;
      border-radius: 5px;
      border: 1px solid var(--border-hi);
      background: var(--bg-0);
      color: var(--text-1);
      font-family: var(--mono);
      font-size: 11px;
      font-weight: 600;
      cursor: pointer;
    }
    .pill-btn.active {
      background: rgba(20, 241, 149, 0.16);
      border-color: var(--sol-cyan);
      color: var(--sol-cyan);
    }

    /* API Inspector pre */
    .json-box {
      background: #05080f;
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 10px;
      font-family: var(--mono);
      font-size: 11px;
      color: #a5f3fc;
      height: 345px;
      overflow: auto;
      white-space: pre-wrap;
      word-break: break-all;
    }
    .method-card {
      background: var(--bg-2);
      border: 1px solid var(--border);
      border-radius: 6px;
      padding: 9px 11px;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    /* Sticky Institutional Footer with Official CoinGecko Attribution */
    .footer {
      height: 36px;
      padding: 0 16px;
      background: var(--bg-1);
      border-top: 1px solid var(--border);
      display: flex;
      align-items: center;
      justify-content: space-between;
      font-size: 11px;
      color: var(--text-2);
      margin-top: auto;
    }
    .cg-footer-link {
      color: #b7f582;
      font-weight: 600;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }

    /* Wallet Modal */
    .modal-backdrop {
      position: fixed;
      inset: 0;
      background: rgba(3, 7, 15, 0.78);
      display: none;
      align-items: center;
      justify-content: center;
      z-index: 50;
      padding: 16px;
    }
    .modal-backdrop.open { display: flex; }
    .modal-card {
      width: 460px;
      max-width: 100%;
      background: var(--bg-1);
      border: 1px solid var(--border-hi);
      border-radius: 10px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 12px;
      box-shadow: 0 20px 50px rgba(0, 0, 0, 0.65);
    }
    .wallet-option {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 11px;
      background: var(--bg-2);
      border: 1px solid var(--border);
      border-radius: 7px;
      cursor: pointer;
    }
    .wallet-option:hover { border-color: var(--sol-cyan); background: var(--bg-3); }

    .error-banner {
      display: none;
      padding: 7px 11px;
      border-radius: 6px;
      background: rgba(244, 63, 94, 0.14);
      border: 1px solid rgba(244, 63, 94, 0.45);
      color: #fecdd3;
      font-size: 11.5px;
    }
    .error-banner.show { display: block; }

    @media (max-width: 1024px) {
      .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
      .split-2 { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="app-shell">
    <!-- Top Institutional Bar -->
    <header class="topbar">
      <div class="brand">
        <div class="brand-mark" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#14f195" stroke-width="2.2">
            <path d="M3 17l6-6 4 4 8-8" />
            <path d="M17 7h4v4" />
          </svg>
        </div>
        <div>
          <div class="brand-title">SolGecko Sentinel</div>
          <div class="brand-sub">Survivorship-Free Solana DEX Execution &amp; LP Risk Engine</div>
        </div>
      </div>

      <div class="topbar-right">
        <div id="data-mode-pill" class="mode-pill demo">
          <span class="dot"></span>
          <span id="data-mode-text">DEMO SNAPSHOT</span>
        </div>
        <a
          class="cg-top-badge"
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          id="cg-attribution-top"
        >
          <span>●</span>
          <span>Data powered by CoinGecko API</span>
        </a>
        <button type="button" class="btn btn-wallet" id="btn-wallet-connect">
          <span id="wallet-btn-label">Connect Phantom / Solflare</span>
        </button>
      </div>
    </header>

    <!-- Navigation Tabs -->
    <nav class="nav-tabs" aria-label="Primary Modules">
      <div class="tab-list">
        <button type="button" class="tab-btn active" data-tab="execution" id="tab-btn-execution">
          <span class="tab-index">A</span>
          <span>Swap Execution &amp; Slippage Auditor</span>
        </button>
        <button type="button" class="tab-btn" data-tab="lp" id="tab-btn-lp">
          <span class="tab-index">B</span>
          <span>Raydium / Orca / Meteora LP Backtester</span>
        </button>
        <button type="button" class="tab-btn" data-tab="rwa" id="tab-btn-rwa">
          <span class="tab-index">C</span>
          <span>Solana RWA &amp; Perp Basis Monitor</span>
        </button>
        <button type="button" class="tab-btn" data-tab="api" id="tab-btn-api">
          <span class="tab-index">D</span>
          <span>API &amp; Survivorship Inspector</span>
        </button>
      </div>
      <div class="nav-meta" id="as-of-clock">Snapshot: 2026-12-17T16:00:00Z</div>
    </nav>

    <main class="workspace">
      <div id="global-error" class="error-banner" role="alert"></div>

      <!-- =====================================================================
           MODULE A: SOLANA SWAP EXECUTION-QUALITY & HIDDEN SLIPPAGE AUDITOR
           ===================================================================== -->
      <section class="view-pane active" id="pane-execution">
        <div class="control-bar">
          <div class="control-group">
            <span class="field-label">Wallet / Tx Sig</span>
            <input
              type="text"
              id="exec-target-input"
              class="input-text input-wide"
              spellcheck="false"
              placeholder="Solana Base58 Wallet (32B) or Tx Signature (64B)"
            />
            <span class="field-label">Flow Preset</span>
            <select id="exec-preset-select" class="select-box"></select>
            <button type="button" class="btn btn-primary" id="btn-run-audit">Audit Execution</button>
          </div>
          <div class="panel-sub" id="exec-scenario-tag">Benchmark: CoinGecko 1m Pool OHLCV TWAP</div>
        </div>

        <div class="kpi-grid">
          <div class="kpi-card">
            <div class="kpi-label">Audited Swap Volume</div>
            <div class="kpi-val" id="exec-kpi-vol">$0.00</div>
            <div class="kpi-sub" id="exec-kpi-fills">0 fills matched to 1m OHLCV</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">VWAP Execution Shortfall</div>
            <div class="kpi-val" id="exec-kpi-shortfall">0.00 bps</div>
            <div class="kpi-sub" id="exec-kpi-shortfall-usd">$0.00 vs CoinGecko 1m TWAP</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Hidden Slippage / MEV</div>
            <div class="kpi-val" id="exec-kpi-hidden">0.00 bps</div>
            <div class="kpi-sub" id="exec-kpi-hidden-usd">$0.00 excess over LP fee tier</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Explicit LP + RPC Fees</div>
            <div class="kpi-val" id="exec-kpi-fees">$0.00</div>
            <div class="kpi-sub">Pool fee bps + Solana lamports</div>
          </div>
          <div class="kpi-card">
            <div class="kpi-label">Pool OHLCV Continuity</div>
            <div class="kpi-val" id="exec-kpi-continuity">100%</div>
            <div class="kpi-sub" id="exec-kpi-gaps">0 synthetic drought bars</div>
          </div>
        </div>

        <div class="split-2">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-title">
                <span>CoinGecko 1-Minute Pool OHLCV &amp; Fill Shortfall Markers</span>
              </div>
              <div class="panel-sub" id="exec-pool-badge">Pool: Orca 4bps</div>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">
                <canvas id="canvas-exec-ohlcv"></canvas>
              </div>
              <div class="chart-legend">
                <span class="legend-item"><span class="swatch" style="background:#10b981"></span>Up 1m Candle</span>
                <span class="legend-item"><span class="swatch" style="background:#f43f5e"></span>Down 1m Candle</span>
                <span class="legend-item"><span class="swatch" style="background:#38bdf8"></span>1m TWAP Benchmark</span>
                <span class="legend-item"><span class="swatch" style="background:#fbbf24"></span>Forward-Filled Gap Bar</span>
                <span class="legend-item"><span class="swatch" style="background:#ffffff;border-radius:50%"></span>Audited Fill Marker</span>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div class="panel-title">Fill-by-Fill Implementation Shortfall &amp; MEV Decomposition</div>
              <div class="panel-sub">/onchain/networks/solana/pools/{addr}/ohlcv/minute</div>
            </div>
            <div class="panel-body" style="padding:0;">
              <div class="table-wrap">
                <table class="qtable" id="exec-fills-table">
                  <thead>
                    <tr>
                      <th>Tx / UTC</th>
                      <th>DEX Venue</th>
                      <th>Side / Notional</th>
                      <th class="r">Exec vs TWAP</th>
                      <th class="r">Shortfall</th>
                      <th class="r">Hidden MEV</th>
                      <th>Audit Grade</th>
                    </tr>
                  </thead>
                  <tbody id="exec-fills-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- =====================================================================
           MODULE B: RAYDIUM / ORCA / METEORA LP FEE-VS-IL PLANNER & BACKTESTER
           ===================================================================== -->
      <section class="view-pane" id="pane-lp">
        <div class="control-bar">
          <div class="control-group">
            <span class="field-label">Pair</span>
            <div class="pill-group" id="lp-token-pills">
              <button type="button" class="pill-btn active" data-token="SOL">SOL/USDC</button>
              <button type="button" class="pill-btn" data-token="JUP">JUP/USDC</button>
              <button type="button" class="pill-btn" data-token="JLP">JLP/USDC</button>
            </div>
            <span class="field-label">Capital ($)</span>
            <input type="number" id="lp-capital-input" class="input-text input-sm" value="10000" min="100" step="500" />
            <span class="field-label">CLMM Range (±%)</span>
            <input type="number" id="lp-range-input" class="input-text" style="width:62px" value="15" min="3" max="80" />
            <span class="field-label">Horizon (D)</span>
            <select id="lp-horizon-select" class="select-box">
              <option value="7">7D</option>
              <option value="14" selected>14D</option>
              <option value="30">30D</option>
            </select>
            <span class="field-label">Slippage (bps)</span>
            <input type="number" id="lp-slip-input" class="input-text" style="width:58px" value="8" min="0" max="100" />
            <label style="display:inline-flex;align-items:center;gap:5px;font-size:11px;color:var(--text-1);cursor:pointer;">
              <input type="checkbox" id="lp-inactive-chk" checked />
              <span>Inactive Pools</span>
            </label>
            <button type="button" class="btn btn-primary" id="btn-run-lp">Backtest Pools</button>
          </div>
        </div>

        <div class="assumptions-bar" id="lp-assumptions-bar"></div>

        <div class="split-2">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-title" id="lp-chart-title">Concentrated vs Full-Range Net PnL &amp; IL Curve</div>
              <div class="panel-sub" id="lp-chart-sub">Click any pool row to inspect payoff</div>
            </div>
            <div class="panel-body">
              <div class="chart-wrap">
                <canvas id="canvas-lp-payoff"></canvas>
              </div>
              <div class="chart-legend">
                <span class="legend-item"><span class="swatch" style="background:#14f195"></span>CLMM Net vs HODL (%)</span>
                <span class="legend-item"><span class="swatch" style="background:#38bdf8"></span>Full-Range Net vs HODL (%)</span>
                <span class="legend-item"><span class="swatch" style="background:#f43f5e"></span>Concentrated Pure IL (%)</span>
                <span class="legend-item"><span class="swatch" style="background:rgba(20,241,149,0.22)"></span>Active CLMM Price Range</span>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div class="panel-title">Solana Pool Comparison (Raydium · Orca · Meteora + Inactive Traps)</div>
              <div class="panel-sub">/onchain/networks/solana/tokens/{mint}/pools</div>
            </div>
            <div class="panel-body" style="padding:0;">
              <div class="table-wrap">
                <table class="qtable" id="lp-pools-table">
                  <thead>
                    <tr>
                      <th>Pool / Venue</th>
                      <th class="r">TVL / 24h Vol</th>
                      <th class="r">Fee / Slip</th>
                      <th class="r">Active %</th>
                      <th class="r">CLMM APR</th>
                      <th class="r">Hist. IL</th>
                      <th class="r">Net vs HODL</th>
                      <th>Survivorship</th>
                    </tr>
                  </thead>
                  <tbody id="lp-pools-tbody"></tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- =====================================================================
           MODULE C: SOLANA RWA / TOKENIZED-ASSET & PERP BASIS MONITOR
           ===================================================================== -->
      <section class="view-pane" id="pane-rwa">
        <div class="control-bar">
          <div class="control-group">
            <span class="field-label">Execution / Carry Notional</span>
            <div class="pill-group" id="rwa-notional-pills">
              <button type="button" class="pill-btn" data-notional="10000">$10,000</button>
              <button type="button" class="pill-btn active" data-notional="25000">$25,000</button>
              <button type="button" class="pill-btn" data-notional="100000">$100,000</button>
            </div>
            <span class="field-label">Risk Filter</span>
            <select id="rwa-filter-select" class="select-box">
              <option value="ALL">All RWA &amp; Perp Venues</option>
              <option value="HIGH_MEDIUM">Dislocations &amp; Risk Alerts Only</option>
            </select>
          </div>
          <div class="panel-sub" id="rwa-alert-summary">Monitoring 5 Solana RWAs &amp; 4 Perp Basis Feeds</div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">Solana Tokenized Treasuries &amp; xStocks DEX-vs-NAV Parity Monitor</div>
            <div class="panel-sub">/simple/token_price/solana + /onchain/networks/solana/tokens/{mint}/pools</div>
          </div>
          <div class="panel-body" style="padding:0;">
            <div class="table-wrap">
              <table class="qtable">
                <thead>
                  <tr>
                    <th>Asset / Category</th>
                    <th>Solana Mint &amp; DEX</th>
                    <th class="r">DEX Pool Price</th>
                    <th class="r">Ref NAV / Index</th>
                    <th class="r">NAV Spread</th>
                    <th class="r">Pool Reserve</th>
                    <th class="r">Impact @ Notional</th>
                    <th>Session / Risk Badge</th>
                  </tr>
                </thead>
                <tbody id="rwa-assets-tbody"></tbody>
              </table>
            </div>
          </div>
        </div>

        <div class="panel">
          <div class="panel-head">
            <div class="panel-title">CoinGecko Derivatives — Solana Ecosystem Perp Funding &amp; Cash-and-Carry Basis</div>
            <div class="panel-sub">/api/v3/derivatives (Net 30D Carry deducts Solana DEX fee + Perp taker fee + 6bps slip)</div>
          </div>
          <div class="panel-body" style="padding:0;">
            <div class="table-wrap">
              <table class="qtable">
                <thead>
                  <tr>
                    <th>Contract / Venue</th>
                    <th class="r">Perp Mark</th>
                    <th class="r">Spot Index</th>
                    <th class="r">Basis (bps)</th>
                    <th class="r">8h Funding</th>
                    <th class="r">Gross Funding APR</th>
                    <th class="r">Net 30D Carry (APR / $)</th>
                    <th>Basis Regime Badge</th>
                  </tr>
                </thead>
                <tbody id="rwa-perps-tbody"></tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      <!-- =====================================================================
           MODULE D: WALLET ADAPTER, SURVIVORSHIP METHODOLOGY & LIVE API INSPECTOR
           ===================================================================== -->
      <section class="view-pane" id="pane-api">
        <div class="split-2">
          <div class="panel">
            <div class="panel-head">
              <div class="panel-title">Survivorship-Free Engineering &amp; Solana Wallet Status</div>
              <div class="panel-sub">Cloudflare Worker: sol-gecko-sentinel</div>
            </div>
            <div class="panel-body" style="gap:9px;">
              <div class="method-card">
                <div style="font-weight:700;color:var(--sol-cyan);">1. Why Survivorship-Free OHLCV Matters on Solana</div>
                <div style="color:var(--text-1);font-size:11.5px;">
                  CoinGecko Onchain <code>/ohlcv/{timeframe}</code> skips zero-trade intervals by default and DEX liquidity frequently migrates across Orca/Meteora/Raydium bins. Naive LP tools divide 24h volume by TVL on active bars only. SolGecko Sentinel reconstructs synthetic zero-volume drought candles (<code>0% fee accrual</code>) and retains <code>include_inactive_source=true</code> pools with explicit trap warnings.
                </div>
              </div>
              <div class="method-card">
                <div style="font-weight:700;color:var(--sky);">2. Connected Solana Wallet Provider (Phantom / Solflare)</div>
                <div id="api-wallet-readout" class="num" style="color:var(--text-1);font-size:11.5px;">
                  Status: No browser extension connected — click "Connect Phantom / Solflare" to pair window.solana or load a verified institutional desk wallet.
                </div>
              </div>
              <div class="method-card">
                <div style="font-weight:700;color:#b7f582;">3. CoinGecko API Attribution &amp; Keyless Demo Resilience</div>
                <div style="color:var(--text-1);font-size:11.5px;">
                  Supports keyless public CoinGecko Demo endpoints out of the box plus optional <code>CG_API_KEY</code> via <code>.env.example</code> / Cloudflare Worker Secrets (never hardcoded). Every UI view and JSON endpoint embeds official <a href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">Data powered by CoinGecko API</a> attribution.
                </div>
              </div>
            </div>
          </div>

          <div class="panel">
            <div class="panel-head">
              <div class="panel-title">Typed Worker JSON Endpoint Inspector</div>
              <div class="pill-group" id="api-endpoint-buttons">
                <button type="button" class="pill-btn active" data-ep="/api/health">/api/health</button>
                <button type="button" class="pill-btn" data-ep="/api/execution-audit">/api/execution-audit</button>
                <button type="button" class="pill-btn" data-ep="/api/lp-backtest?token=SOL&capital=10000&rangePct=15">/api/lp-backtest</button>
                <button type="button" class="pill-btn" data-ep="/api/pools?token=SOL&includeInactive=true">/api/pools</button>
                <button type="button" class="pill-btn" data-ep="/api/rwa-basis?notional=25000">/api/rwa-basis</button>
              </div>
            </div>
            <div class="panel-body">
              <pre class="json-box" id="api-json-viewer"></pre>
            </div>
          </div>
        </div>
      </section>
    </main>

    <!-- Persistent Official Attribution Footer -->
    <footer class="footer">
      <div>
        <span class="num">SolGecko Sentinel v1.0.0</span> · Cloudflare Worker + Solana JSON-RPC · Explicit Fee &amp; Slippage Assumptions
      </div>
      <div>
        <a
          class="cg-footer-link"
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          id="cg-attribution-footer"
        >
          <span>Data powered by CoinGecko API ↗</span>
        </a>
      </div>
    </footer>
  </div>

  <!-- 1-Click Phantom / Solflare Wallet Connect & Institutional Signer Modal -->
  <div class="modal-backdrop" id="wallet-modal" role="dialog" aria-modal="true" aria-labelledby="wallet-modal-title">
    <div class="modal-card">
      <div style="display:flex;align-items:center;justify-content:space-between;">
        <div id="wallet-modal-title" style="font-size:14px;font-weight:700;">Connect Solana Wallet (window.solana)</div>
        <button type="button" class="btn" id="btn-close-wallet-modal">Close</button>
      </div>
      <div id="wallet-provider-status" style="font-size:11.5px;color:var(--text-2);">
        Detecting injected Phantom (window.solana) or Solflare (window.solflare) provider...
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <div class="wallet-option" id="btn-connect-injected">
          <div>
            <div style="font-weight:700;color:var(--sol-cyan);">Phantom / Solflare Browser Extension</div>
            <div style="font-size:11px;color:var(--text-2);">Calls <code>window.solana.connect()</code> (read-only public key audit)</div>
          </div>
          <span class="badge b-cyan" id="injected-badge">DETECT</span>
        </div>
        <div style="font-size:10.5px;text-transform:uppercase;color:var(--text-2);font-weight:600;margin-top:4px;">
          Or Audit Verified Institutional / Retail Sample Wallets (Zero Extension Needed)
        </div>
        <div id="modal-sample-wallets" style="display:flex;flex-direction:column;gap:6px;"></div>
      </div>
    </div>
  </div>

  <script>
    window.__BOOTSTRAP__ = ${safeJson};

    (function () {
      const state = {
        activeTab: "execution",
        connectedWallet: null,
        connectedProvider: null,
        execution: window.__BOOTSTRAP__.execution,
        lp: window.__BOOTSTRAP__.lp,
        selectedLpPoolIdx: 0,
        rwa: window.__BOOTSTRAP__.rwa,
        health: window.__BOOTSTRAP__.health,
        selectedToken: "SOL",
        rwaNotional: 25000,
        rwaFilter: "ALL"
      };

      const $ = (id) => document.getElementById(id);
      const fmtUsd = (n, d = 2) => {
        const v = Number(n || 0);
        const sign = v < 0 ? "-" : "";
        return sign + "$" + Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
      };
      const fmtCompactUsd = (n) => {
        const v = Math.abs(Number(n || 0));
        if (v >= 1e9) return "$" + (v / 1e9).toFixed(2) + "B";
        if (v >= 1e6) return "$" + (v / 1e6).toFixed(2) + "M";
        if (v >= 1e3) return "$" + (v / 1e3).toFixed(1) + "K";
        return fmtUsd(v, 2);
      };
      const shortAddr = (s) => (s && s.length > 12 ? s.slice(0, 5) + "…" + s.slice(-4) : s || "");

      function showError(msg) {
        const el = $("global-error");
        if (!msg) {
          el.textContent = "";
          el.classList.remove("show");
          return;
        }
        el.textContent = msg;
        el.classList.add("show");
      }

      function syncDataModeBadge(payload) {
        if (!payload) return;
        const pill = $("data-mode-pill");
        const txt = $("data-mode-text");
        const isLive = payload.dataMode === "LIVE_COINGECKO_SOLANA_RPC";
        pill.className = "mode-pill " + (isLive ? "live" : "demo");
        txt.textContent = isLive ? "LIVE COINGECKO + SOLANA RPC" : "DEMO SNAPSHOT";
        $("as-of-clock").textContent = (isLive ? "Live UTC: " : "Snapshot: ") + (payload.asOf || "");
      }

      // ======================== TAB NAVIGATION ========================
      function switchTab(tabId) {
        state.activeTab = tabId;
        document.querySelectorAll(".tab-btn").forEach((b) => {
          b.classList.toggle("active", b.dataset.tab === tabId);
        });
        document.querySelectorAll(".view-pane").forEach((p) => {
          p.classList.toggle("active", p.id === "pane-" + tabId);
        });
        showError("");
        if (tabId === "execution") renderExecutionView();
        if (tabId === "lp") renderLpView();
        if (tabId === "rwa") renderRwaView();
        if (tabId === "api") renderApiView();
      }

      document.querySelectorAll(".tab-btn").forEach((btn) => {
        btn.addEventListener("click", () => switchTab(btn.dataset.tab));
      });

      // ======================== MODULE A: EXECUTION AUDITOR ========================
      function populatePresets() {
        const sel = $("exec-preset-select");
        const presets = (state.execution && state.execution.samplePresets) || [];
        sel.innerHTML = "";
        presets.forEach((p) => {
          const opt = document.createElement("option");
          opt.value = p.target;
          opt.textContent = p.label;
          sel.appendChild(opt);
        });
        if (state.execution && state.execution.target) {
          $("exec-target-input").value = state.execution.target;
          sel.value = state.execution.target;
        }
        sel.addEventListener("change", () => {
          $("exec-target-input").value = sel.value;
          fetchExecutionAudit(sel.value);
        });
      }

      async function fetchExecutionAudit(targetOverride) {
        showError("");
        const target = (targetOverride !== undefined ? targetOverride : $("exec-target-input").value).trim();
        try {
          const res = await fetch("/api/execution-audit?target=" + encodeURIComponent(target));
          const data = await res.json();
          if (!res.ok || !data.ok) {
            showError(data.error || "Execution audit failed.");
            return;
          }
          state.execution = data;
          syncDataModeBadge(data);
          renderExecutionView();
        } catch (err) {
          showError("Execution audit request failed: " + err.message);
        }
      }

      $("btn-run-audit").addEventListener("click", () => fetchExecutionAudit());

      function renderExecutionView() {
        const ex = state.execution;
        if (!ex) return;
        syncDataModeBadge(ex);
        $("exec-target-input").value = ex.target || "";
        $("exec-scenario-tag").textContent = ex.scenarioLabel || "CoinGecko 1m OHLCV TWAP Audit";
        $("exec-pool-badge").textContent = "Benchmark Pool: " + shortAddr(ex.benchmarkPoolAddress);

        const s = ex.summary || {};
        const surv = ex.survivorship || {};
        $("exec-kpi-vol").textContent = fmtUsd(s.totalVolumeUsd, 2);
        $("exec-kpi-fills").textContent = s.fillCount + " swap fills matched to 1m candles";

        const sfEl = $("exec-kpi-shortfall");
        sfEl.textContent = (s.volumeWeightedShortfallBps >= 0 ? "+" : "") + s.volumeWeightedShortfallBps.toFixed(2) + " bps";
        sfEl.className = "kpi-val " + (s.volumeWeightedShortfallBps <= 0 ? "pos" : s.volumeWeightedShortfallBps > 25 ? "neg" : "warn");
        $("exec-kpi-shortfall-usd").textContent = fmtUsd(s.netShortfallUsd, 2) + " vs CoinGecko 1m TWAP";

        const hidEl = $("exec-kpi-hidden");
        hidEl.textContent = s.volumeWeightedHiddenSlippageBps.toFixed(2) + " bps";
        hidEl.className = "kpi-val " + (s.volumeWeightedHiddenSlippageBps > 15 ? "neg" : "pos");
        $("exec-kpi-hidden-usd").textContent = fmtUsd(s.hiddenSlippageUsd, 2) + " excess (" + s.mevSandwichAlerts + " MEV alerts)";

        $("exec-kpi-fees").textContent = fmtUsd(s.explicitFeesUsd, 2);
        $("exec-kpi-continuity").textContent = ((surv.liquidityContinuityRatio || 0) * 100).toFixed(1) + "%";
        $("exec-kpi-gaps").textContent = (surv.syntheticZeroVolumeBars || 0) + " synthetic drought bars detected";

        const tbody = $("exec-fills-tbody");
        tbody.innerHTML = "";
        (ex.fills || []).forEach((f) => {
          const tr = document.createElement("tr");
          const gradeBadge =
            f.qualityGrade === "PRICE_IMPROVEMENT"
              ? '<span class="badge b-green">PRICE IMPROVED</span>'
              : f.qualityGrade === "INSTITUTIONAL_TIGHT"
              ? '<span class="badge b-cyan">TIGHT FILL</span>'
              : f.qualityGrade === "MEV_SANDWICH_ALERT"
              ? '<span class="badge b-red">MEV SANDWICH</span>'
              : '<span class="badge b-amber">GAP / IMPACT</span>';

          const sfClass = f.shortfallBps <= 0 ? "pos" : f.shortfallBps > 28 ? "neg" : "warn";
          const timeStr = (f.isoTime || "").slice(11, 19);
          tr.innerHTML =
            '<td class="num"><div style="color:var(--text-0);font-weight:600">' + shortAddr(f.signature) + '</div><div style="color:var(--text-2);font-size:10px">' + timeStr + " UTC</div></td>" +
            "<td><div class='cell-clip'>" + f.dexName + '</div><div class="num cell-clip" style="color:var(--text-2);font-size:9.2px">Fee ' + f.poolFeeBps + "bp · " + f.candleMatchType.replace(/_/g, " ") + "</div></td>" +
            '<td class="num"><span class="' + (f.side === "BUY" ? "pos" : "warn") + '" style="font-weight:700">' + f.side + "</span> " + f.baseAmount.toLocaleString("en-US", { maximumFractionDigits: 2 }) + " " + f.baseSymbol + '<div style="color:var(--text-2);font-size:10px">' + fmtUsd(f.quoteAmountUsd, 2) + "</div></td>" +
            '<td class="r num"><div>$' + f.executedPriceUsd.toFixed(4) + '</div><div style="color:var(--text-2);font-size:10px">TWAP $' + f.candleTwapUsd.toFixed(4) + "</div></td>" +
            '<td class="r num ' + sfClass + '" style="font-weight:700">' + (f.shortfallBps >= 0 ? "+" : "") + f.shortfallBps.toFixed(2) + ' bps<div style="font-size:10px">' + fmtUsd(f.shortfallUsd, 2) + "</div></td>" +
            '<td class="r num ' + (f.hiddenSlippageBps > 15 ? "neg" : "text-1") + '">' + f.hiddenSlippageBps.toFixed(2) + ' bps<div style="font-size:10px;color:var(--text-2)">' + fmtUsd(f.hiddenSlippageUsd, 2) + "</div></td>" +
            "<td>" + gradeBadge + "</td>";
          tbody.appendChild(tr);
        });

        drawExecutionCandlesCanvas($("canvas-exec-ohlcv"), ex.candles || [], ex.fills || []);
      }

      function drawExecutionCandlesCanvas(canvas, candles, fills) {
        if (!canvas || candles.length === 0) return;
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const W = Math.max(360, Math.floor(rect.width || 560));
        const H = Math.max(220, Math.floor(rect.height || 292));
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const ctx = canvas.getContext("2d");
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, W, H);

        const pad = { top: 18, right: 56, bottom: 26, left: 12 };
        const plotW = W - pad.left - pad.right;
        const plotH = H - pad.top - pad.bottom;

        let minP = Infinity;
        let maxP = -Infinity;
        candles.forEach((c) => {
          if (c.low < minP) minP = c.low;
          if (c.high > maxP) maxP = c.high;
        });
        fills.forEach((f) => {
          if (f.executedPriceUsd < minP) minP = f.executedPriceUsd;
          if (f.executedPriceUsd > maxP) maxP = f.executedPriceUsd;
        });
        const span = Math.max(1e-6, maxP - minP);
        minP -= span * 0.1;
        maxP += span * 0.12;

        const yOf = (p) => pad.top + (1 - (p - minP) / (maxP - minP)) * plotH;
        const stepX = plotW / Math.max(1, candles.length);

        // Horizontal price grid
        ctx.strokeStyle = "rgba(30, 47, 74, 0.55)";
        ctx.lineWidth = 1;
        ctx.font = "10px monospace";
        ctx.fillStyle = "#8ca0ba";
        for (let g = 0; g <= 4; g++) {
          const p = minP + ((maxP - minP) * g) / 4;
          const y = yOf(p);
          ctx.beginPath();
          ctx.moveTo(pad.left, y);
          ctx.lineTo(W - pad.right, y);
          ctx.stroke();
          ctx.fillText("$" + p.toFixed(p < 5 ? 3 : 2), W - pad.right + 5, y + 3);
        }

        // Draw synthetic gap shading & candlesticks
        const bodyW = Math.max(2.5, Math.min(8, stepX * 0.62));
        candles.forEach((c, idx) => {
          const cx = pad.left + idx * stepX + stepX * 0.5;
          if (c.syntheticGap) {
            ctx.fillStyle = "rgba(245, 158, 11, 0.12)";
            ctx.fillRect(pad.left + idx * stepX, pad.top, stepX, plotH);
          }
          const isUp = c.close >= c.open;
          const color = c.syntheticGap ? "#f59e0b" : isUp ? "#10b981" : "#f43f5e";
          ctx.strokeStyle = color;
          ctx.fillStyle = color;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(cx, yOf(c.high));
          ctx.lineTo(cx, yOf(c.low));
          ctx.stroke();

          const yOpen = yOf(c.open);
          const yClose = yOf(c.close);
          const topY = Math.min(yOpen, yClose);
          const bh = Math.max(1.5, Math.abs(yClose - yOpen));
          ctx.fillRect(cx - bodyW / 2, topY, bodyW, bh);
        });

        // Draw 1m TWAP benchmark curve
        ctx.strokeStyle = "#38bdf8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        candles.forEach((c, idx) => {
          const cx = pad.left + idx * stepX + stepX * 0.5;
          const twap = (c.open + c.high + c.low + c.close) / 4;
          const y = yOf(twap);
          if (idx === 0) ctx.moveTo(cx, y);
          else ctx.lineTo(cx, y);
        });
        ctx.stroke();

        // Draw Fill Execution Markers
        fills.forEach((f) => {
          const bucket = Math.floor(f.blockTime / 60) * 60;
          let bestIdx = candles.findIndex((c) => c.ts === bucket);
          if (bestIdx < 0) bestIdx = candles.length - 4;
          const cx = pad.left + bestIdx * stepX + stepX * 0.5;
          const fy = yOf(f.executedPriceUsd);

          const markerColor =
            f.shortfallBps <= 0 ? "#14f195" : f.qualityGrade === "MEV_SANDWICH_ALERT" ? "#fb7185" : "#fbbf24";

          ctx.fillStyle = markerColor;
          ctx.strokeStyle = "#060a11";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.arc(cx, fy, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          const tag = (f.shortfallBps >= 0 ? "+" : "") + f.shortfallBps.toFixed(0) + "bps";
          ctx.font = "bold 9.5px monospace";
          ctx.fillStyle = markerColor;
          const tx = Math.min(W - pad.right - 44, Math.max(pad.left + 4, cx - 18));
          const ty = fy > pad.top + 22 ? fy - 8 : fy + 15;
          ctx.fillText(tag, tx, ty);
        });

        // Time axis labels
        ctx.fillStyle = "#8ca0ba";
        ctx.font = "10px monospace";
        const firstT = new Date(candles[0].ts * 1000).toISOString().slice(11, 16);
        const midT = new Date(candles[Math.floor(candles.length / 2)].ts * 1000).toISOString().slice(11, 16);
        const lastT = new Date(candles[candles.length - 1].ts * 1000).toISOString().slice(11, 16);
        ctx.fillText(firstT + " UTC", pad.left + 2, H - 8);
        ctx.fillText(midT + " UTC", pad.left + plotW * 0.45, H - 8);
        ctx.fillText(lastT + " UTC", pad.left + plotW - 58, H - 8);
      }

      // ======================== MODULE B: LP BACKTESTER ========================
      document.querySelectorAll("#lp-token-pills .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("#lp-token-pills .pill-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          state.selectedToken = btn.dataset.token;
          fetchLpBacktest();
        });
      });

      $("btn-run-lp").addEventListener("click", () => fetchLpBacktest());
      $("lp-inactive-chk").addEventListener("change", () => fetchLpBacktest());

      async function fetchLpBacktest() {
        showError("");
        const cap = $("lp-capital-input").value || 10000;
        const rng = $("lp-range-input").value || 15;
        const days = $("lp-horizon-select").value || 14;
        const slip = $("lp-slip-input").value || 8;
        const inc = $("lp-inactive-chk").checked;

        try {
          const qs = new URLSearchParams({
            token: state.selectedToken,
            capital: String(cap),
            rangePct: String(rng),
            horizonDays: String(days),
            slippageBps: String(slip),
            includeInactive: String(inc)
          });
          const res = await fetch("/api/lp-backtest?" + qs.toString());
          const data = await res.json();
          if (!res.ok || !data.ok) {
            showError(data.error || "LP Backtest failed.");
            return;
          }
          state.lp = data;
          state.selectedLpPoolIdx = 0;
          syncDataModeBadge(data);
          renderLpView();
        } catch (err) {
          showError("LP backtest error: " + err.message);
        }
      }

      function renderLpView() {
        const lp = state.lp;
        if (!lp || !lp.pools || lp.pools.length === 0) return;
        syncDataModeBadge(lp);
        const selPool = lp.pools[Math.min(state.selectedLpPoolIdx, lp.pools.length - 1)];
        const a = selPool.assumptions;
        const m = selPool.marketSnapshot;

        $("lp-assumptions-bar").innerHTML =
          '<div style="font-weight:700;color:var(--sky)">Explicit Model Assumptions (' + selPool.poolName + '):</div>' +
          '<div style="display:flex;flex-wrap:wrap;gap:6px;">' +
          '<span class="assumption-chip">LP Fee: ' + a.poolFeeTierBps + " bps</span>" +
          '<span class="assumption-chip">Entry/Exit Slip: ' + a.assumedEntryExitSlippageBps + " bps</span>" +
          '<span class="assumption-chip">CLMM Competition Discount: ' + a.activeLiquidityCompetitionFactor + "x</span>" +
          '<span class="assumption-chip">Rebalances: ' + a.estimatedRebalanceCount + " (" + a.totalConcentratedFrictionBps + " bps drag)</span>" +
          '<span class="assumption-chip">Realized Ann. Vol: ' + m.realizedVolatilityAnnualPct.toFixed(1) + "%</span>" +
          "</div>";

        $("lp-chart-title").textContent = selPool.poolName + " — " + selPool.dexLabel;
        $("lp-chart-sub").textContent =
          "Range $" + m.lowerRangeUsd.toFixed(2) + "–$" + m.upperRangeUsd.toFixed(2) + " (" + selPool.concentrated.concentrationFactor.toFixed(1) + "x cap. eff.)";

        const tbody = $("lp-pools-tbody");
        tbody.innerHTML = "";
        lp.pools.forEach((p, idx) => {
          const tr = document.createElement("tr");
          if (idx === state.selectedLpPoolIdx) tr.classList.add("selected-row");
          if (p.isInactive) tr.classList.add("inactive-row");
          tr.style.cursor = "pointer";
          tr.addEventListener("click", () => {
            state.selectedLpPoolIdx = idx;
            renderLpView();
          });

          const netUsd = p.concentrated.netVsHodlUsd;
          const netClass = netUsd >= 0 ? "pos" : "neg";
          const survBadge =
            p.survivorshipStatus === "INACTIVE_MIGRATED_POOL"
              ? '<span class="badge b-red">MIGRATED TRAP</span>'
              : p.survivorshipStatus === "SPARSE_LIQUIDITY_WARNING"
              ? '<span class="badge b-amber">SPARSE OHLCV</span>'
              : '<span class="badge b-green">CONTINUOUS</span>';

          tr.innerHTML =
            "<td><div class='cell-clip' style='font-weight:700;color:var(--text-0)'>" + p.poolName + "</div><div class='cell-clip' style='font-size:9.2px;color:var(--text-2)'>" + p.dexLabel + "</div></td>" +
            '<td class="r num"><div>' + fmtCompactUsd(p.marketSnapshot.reserveUsd) + '</div><div style="font-size:10px;color:var(--text-2)">Vol ' + fmtCompactUsd(p.marketSnapshot.volume24hUsd) + "</div></td>" +
            '<td class="r num"><div>' + p.assumptions.poolFeeTierBps + ' bps</div><div style="font-size:10px;color:var(--text-2)">Slip ' + p.assumptions.assumedEntryExitSlippageBps + " bps</div></td>" +
            '<td class="r num"><div>' + p.marketSnapshot.feeEarningActivePct.toFixed(1) + '%</div><div style="font-size:10px;color:var(--text-2)">Cont. ' + p.marketSnapshot.liquidityContinuityPct.toFixed(0) + "%</div></td>" +
            '<td class="r num" style="color:var(--sol-cyan);font-weight:700">' + p.concentrated.projectedFeeAprPct.toFixed(1) + '%<div style="font-size:10px;color:var(--text-2)">FR ' + p.fullRange.baseFeeAprPct.toFixed(1) + "%</div></td>" +
            '<td class="r num neg">' + p.concentrated.impermanentLossPct.toFixed(2) + '%<div style="font-size:10px;color:var(--text-2)">Fric -$' + p.concentrated.frictionCostUsd.toFixed(1) + "</div></td>" +
            '<td class="r num ' + netClass + '" style="font-weight:700">' + (netUsd >= 0 ? "+" : "") + fmtUsd(netUsd, 2) + '<div style="font-size:10px">' + (p.concentrated.netVsHodlPct >= 0 ? "+" : "") + p.concentrated.netVsHodlPct.toFixed(2) + "%</div></td>" +
            "<td>" + survBadge + "</td>";
          tbody.appendChild(tr);
        });

        drawLpPayoffCanvas($("canvas-lp-payoff"), selPool);
      }

      function drawLpPayoffCanvas(canvas, poolReport) {
        const curve = (poolReport && poolReport.payoffCurve) || [];
        if (!canvas || curve.length === 0) return;
        const rect = canvas.parentElement.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        const W = Math.max(360, Math.floor(rect.width || 540));
        const H = Math.max(220, Math.floor(rect.height || 292));
        canvas.width = W * dpr;
        canvas.height = H * dpr;
        const ctx = canvas.getContext("2d");
        ctx.scale(dpr, dpr);
        ctx.clearRect(0, 0, W, H);

        const pad = { top: 18, right: 48, bottom: 28, left: 14 };
        const plotW = W - pad.left - pad.right;
        const plotH = H - pad.top - pad.bottom;

        let minY = -12;
        let maxY = 8;
        curve.forEach((pt) => {
          minY = Math.min(minY, pt.concentratedIlPct, pt.concentratedNetVsHodlPct, pt.fullRangeNetVsHodlPct);
          maxY = Math.max(maxY, pt.concentratedNetVsHodlPct, pt.fullRangeNetVsHodlPct, 2);
        });
        minY -= 2;
        maxY += 2.5;

        const minX = curve[0].priceRatio;
        const maxX = curve[curve.length - 1].priceRatio;
        const xOf = (r) => pad.left + ((r - minX) / (maxX - minX)) * plotW;
        const yOf = (v) => pad.top + (1 - (v - minY) / (maxY - minY)) * plotH;

        // Shaded CLMM active range band [1 - w, 1 + w]
        const wFrac = (poolReport.concentrated.rangeWidthPct || 15) / 100;
        const rx1 = xOf(Math.max(minX, 1 - wFrac));
        const rx2 = xOf(Math.min(maxX, 1 + wFrac));
        ctx.fillStyle = "rgba(20, 241, 149, 0.08)";
        ctx.fillRect(rx1, pad.top, Math.max(2, rx2 - rx1), plotH);

        // Grid & zero breakeven line
        ctx.font = "10px monospace";
        for (let g = 0; g <= 4; g++) {
          const val = minY + ((maxY - minY) * g) / 4;
          const y = yOf(val);
          ctx.strokeStyle = "rgba(30, 47, 74, 0.55)";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(pad.left, y);
          ctx.lineTo(W - pad.right, y);
          ctx.stroke();
          ctx.fillStyle = "#8ca0ba";
          ctx.fillText((val >= 0 ? "+" : "") + val.toFixed(1) + "%", W - pad.right + 4, y + 3);
        }

        if (minY < 0 && maxY > 0) {
          const yZero = yOf(0);
          ctx.strokeStyle = "rgba(226, 232, 240, 0.4)";
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.moveTo(pad.left, yZero);
          ctx.lineTo(W - pad.right, yZero);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const plotSeries = (key, color, width, dashed) => {
          ctx.strokeStyle = color;
          ctx.lineWidth = width;
          if (dashed) ctx.setLineDash([4, 3]);
          ctx.beginPath();
          curve.forEach((pt, idx) => {
            const x = xOf(pt.priceRatio);
            const y = yOf(pt[key]);
            if (idx === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          });
          ctx.stroke();
          if (dashed) ctx.setLineDash([]);
        };

        plotSeries("concentratedIlPct", "#f43f5e", 1.5, true);
        plotSeries("fullRangeNetVsHodlPct", "#38bdf8", 1.8, false);
        plotSeries("concentratedNetVsHodlPct", "#14f195", 2.3, false);

        // X-axis ratio markers
        ctx.fillStyle = "#8ca0ba";
        [0.6, 0.8, 1.0, 1.2, 1.5].forEach((r) => {
          if (r >= minX && r <= maxX) {
            ctx.fillText(r.toFixed(2) + "x", xOf(r) - 12, H - 8);
          }
        });
      }

      // ======================== MODULE C: RWA & PERP BASIS ========================
      document.querySelectorAll("#rwa-notional-pills .pill-btn").forEach((btn) => {
        btn.addEventListener("click", async () => {
          document.querySelectorAll("#rwa-notional-pills .pill-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          state.rwaNotional = Number(btn.dataset.notional || 25000);
          try {
            const res = await fetch("/api/rwa-basis?notional=" + state.rwaNotional);
            const data = await res.json();
            if (res.ok && data.ok) {
              state.rwa = data;
              renderRwaView();
            }
          } catch (err) {
            showError("RWA refresh failed: " + err.message);
          }
        });
      });

      $("rwa-filter-select").addEventListener("change", (e) => {
        state.rwaFilter = e.target.value;
        renderRwaView();
      });

      function badgeForSeverity(badge, severity) {
        const cls = severity === "HIGH" ? "b-red" : severity === "MEDIUM" ? "b-amber" : "b-green";
        return '<span class="badge ' + cls + '">' + badge.replace(/_/g, " ") + "</span>";
      }

      function renderRwaView() {
        const rwa = state.rwa;
        if (!rwa) return;
        syncDataModeBadge(rwa);
        $("rwa-alert-summary").textContent =
          "Simulating " + fmtUsd(rwa.notionalUsd, 0) + " Notional · " + rwa.highRiskAlerts + " High-Severity Risk Alerts";

        const filterFn = (row) => (state.rwaFilter === "HIGH_MEDIUM" ? row.severity !== "LOW" : true);

        const rwaTbody = $("rwa-assets-tbody");
        rwaTbody.innerHTML = "";
        (rwa.rwas || []).filter(filterFn).forEach((a) => {
          const tr = document.createElement("tr");
          const spClass = Math.abs(a.dislocationBps) > 35 ? "warn" : "pos";
          tr.innerHTML =
            "<td><div style='font-weight:700;color:var(--text-0)'>" + a.symbol + " · " + a.name + "</div><div style='font-size:10px;color:var(--text-2)'>" + a.category + (a.apyPct ? " · Yield " + a.apyPct + "% APY" : "") + "</div></td>" +
            "<td class='num'><div>" + shortAddr(a.mintAddress) + "</div><div style='font-size:10px;color:var(--text-2)'>" + a.dexName + " (" + a.poolFeeBps + " bps)</div></td>" +
            "<td class='r num'>$" + a.dexPoolPriceUsd.toFixed(4) + "</td>" +
            "<td class='r num'>$" + a.referenceNavUsd.toFixed(4) + "</td>" +
            "<td class='r num " + spClass + "' style='font-weight:700'>" + (a.dislocationBps >= 0 ? "+" : "") + a.dislocationBps.toFixed(2) + " bps</td>" +
            "<td class='r num'>" + fmtCompactUsd(a.reserveUsd) + "</td>" +
            "<td class='r num " + (a.estImpactAtNotionalBps > 50 ? "neg" : "") + "'>" + a.estImpactAtNotionalBps.toFixed(2) + " bps</td>" +
            "<td>" + badgeForSeverity(a.riskBadge, a.severity) + "</td>";
          rwaTbody.appendChild(tr);
        });

        const perpTbody = $("rwa-perps-tbody");
        perpTbody.innerHTML = "";
        (rwa.perps || []).filter(filterFn).forEach((p) => {
          const tr = document.createElement("tr");
          const carryClass = p.net30dAmortizedCarryAprPct >= 0 ? "pos" : "neg";
          tr.innerHTML =
            "<td><div style='font-weight:700;color:var(--text-0)'>" + p.symbol + "</div><div style='font-size:10px;color:var(--text-2)'>" + p.market + " · OI " + fmtCompactUsd(p.openInterestUsd) + "</div></td>" +
            "<td class='r num'>$" + p.perpPriceUsd.toFixed(4) + "</td>" +
            "<td class='r num'>$" + p.indexPriceUsd.toFixed(4) + "</td>" +
            "<td class='r num " + (Math.abs(p.basisBps) > 30 ? "warn" : "") + "'>" + (p.basisBps >= 0 ? "+" : "") + p.basisBps.toFixed(2) + " bps</td>" +
            "<td class='r num'>" + (p.fundingRatePct >= 0 ? "+" : "") + p.fundingRatePct.toFixed(4) + "%</td>" +
            "<td class='r num'>" + (p.annualizedFundingAprPct >= 0 ? "+" : "") + p.annualizedFundingAprPct.toFixed(2) + "%</td>" +
            "<td class='r num " + carryClass + "' style='font-weight:700'>" + (p.net30dAmortizedCarryAprPct >= 0 ? "+" : "") + p.net30dAmortizedCarryAprPct.toFixed(2) + "% (" + fmtUsd(p.projected30dNetCarryUsd, 0) + "/30d)</td>" +
            "<td>" + badgeForSeverity(p.riskBadge, p.severity) + "</td>";
          perpTbody.appendChild(tr);
        });
      }

      // ======================== MODULE D: API INSPECTOR ========================
      async function inspectEndpoint(ep) {
        $("api-json-viewer").textContent = "Loading " + ep + " ...";
        try {
          const res = await fetch(ep);
          const data = await res.json();
          $("api-json-viewer").textContent = JSON.stringify(data, null, 2);
        } catch (err) {
          $("api-json-viewer").textContent = JSON.stringify({ ok: false, error: err.message }, null, 2);
        }
      }

      document.querySelectorAll("#api-endpoint-buttons .pill-btn").forEach((btn) => {
        btn.addEventListener("click", () => {
          document.querySelectorAll("#api-endpoint-buttons .pill-btn").forEach((b) => b.classList.remove("active"));
          btn.classList.add("active");
          inspectEndpoint(btn.dataset.ep);
        });
      });

      function renderApiView() {
        $("api-json-viewer").textContent = JSON.stringify(state.health, null, 2);
        if (state.connectedWallet) {
          $("api-wallet-readout").textContent =
            "Connected (" + state.connectedProvider + "): " + state.connectedWallet;
        }
      }

      // ======================== 1-CLICK PHANTOM / SOLFLARE CONNECT ========================
      function getInjectedSolanaProvider() {
        if (window.solana && (window.solana.isPhantom || typeof window.solana.connect === "function")) {
          return { name: window.solana.isPhantom ? "Phantom" : "window.solana", provider: window.solana };
        }
        if (window.solflare && typeof window.solflare.connect === "function") {
          return { name: "Solflare", provider: window.solflare };
        }
        return null;
      }

      function openWalletModal() {
        const detected = getInjectedSolanaProvider();
        $("wallet-provider-status").textContent = detected
          ? "Detected " + detected.name + " wallet extension in window.solana. Click below to pair."
          : "No Phantom/Solflare extension injected in this browser context. Connect if available or select a verified Solana desk wallet below.";
        $("injected-badge").textContent = detected ? detected.name.toUpperCase() + " READY" : "NO EXT";
        $("injected-badge").className = "badge " + (detected ? "b-green" : "b-amber");

        const container = $("modal-sample-wallets");
        container.innerHTML = "";
        const presets = (state.execution && state.execution.samplePresets) || [];
        presets.filter((p) => p.kind === "address").forEach((p) => {
          const row = document.createElement("div");
          row.className = "wallet-option";
          row.innerHTML =
            "<div><div style='font-weight:600;color:var(--text-0)'>" + p.label + "</div>" +
            "<div class='num' style='font-size:10.5px;color:var(--text-2)'>" + p.target + "</div></div>" +
            "<span class='badge b-cyan'>AUDIT</span>";
          row.addEventListener("click", () => {
            applyConnectedWallet(p.target, "Sample Desk");
            closeWalletModal();
          });
          container.appendChild(row);
        });

        $("wallet-modal").classList.add("open");
      }

      function closeWalletModal() {
        $("wallet-modal").classList.remove("open");
      }

      function applyConnectedWallet(pubkeyStr, providerLabel) {
        state.connectedWallet = pubkeyStr;
        state.connectedProvider = providerLabel;
        $("wallet-btn-label").textContent = providerLabel + ": " + shortAddr(pubkeyStr);
        $("exec-target-input").value = pubkeyStr;
        switchTab("execution");
        fetchExecutionAudit(pubkeyStr);
      }

      $("btn-wallet-connect").addEventListener("click", openWalletModal);
      $("btn-close-wallet-modal").addEventListener("click", closeWalletModal);
      $("btn-connect-injected").addEventListener("click", async () => {
        const detected = getInjectedSolanaProvider();
        if (!detected) {
          $("wallet-provider-status").textContent =
            "window.solana / window.solflare not found in this browser — pick any verified Solana wallet below to run an immediate audit.";
          return;
        }
        try {
          const resp = await detected.provider.connect();
          const pubkey = (resp && resp.publicKey && resp.publicKey.toString()) ||
            (detected.provider.publicKey && detected.provider.publicKey.toString());
          if (pubkey) {
            applyConnectedWallet(pubkey, detected.name);
            closeWalletModal();
          }
        } catch (err) {
          $("wallet-provider-status").textContent = "Wallet connection declined: " + err.message;
        }
      });

      window.addEventListener("resize", () => {
        if (state.activeTab === "execution") renderExecutionView();
        if (state.activeTab === "lp") renderLpView();
      });

      // Boot initial deterministic hydration
      populatePresets();
      renderExecutionView();
      renderLpView();
      renderRwaView();

      // Expose deterministic automation handle for headless screenshot verification & E2E tests
      window.__SENTINEL_APP__ = {
        switchTab,
        openWalletModal,
        closeWalletModal,
        getState: () => ({
          activeTab: state.activeTab,
          dataMode: state.execution ? state.execution.dataMode : "DEMO_SNAPSHOT",
          fillCount: state.execution ? state.execution.fills.length : 0,
          lpPoolCount: state.lp ? state.lp.pools.length : 0,
          rwaCount: state.rwa ? state.rwa.rwas.length : 0
        })
      };
    })();
  </script>
</body>
</html>`;
}
