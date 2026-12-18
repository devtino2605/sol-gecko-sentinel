# SolGecko Sentinel — Build Station: Winter Challenge | Race Updates Log

- **Live Application:** https://sol-gecko-sentinel.hoaicoder0503.workers.dev
- **Repository:** https://github.com/devtino2605/sol-gecko-sentinel
- **Builder:** `@devtino2605` (Da Nang, Vietnam)

## Race Update #1 (2026-12-18) — Survivorship-Free Solana DEX Execution & LP Risk Engine

### 1. What inspired me to build?
Traders sizing into long-tail Solana pools across Orca Whirlpools, Meteora DLMM, and Raydium AMM V4 usually see headline APR or pool TVL without seeing three real execution hazards: multi-hop implementation shortfall and MEV sandwiching vs 1-minute TWAP, concentrated-liquidity Impermanent Loss exceeding fee APR during volatility spikes, and missing OHLCV drought candles on thin pools distorting backtests. I built SolGecko Sentinel on Cloudflare Workers + Solana JSON-RPC + CoinGecko Onchain Pool OHLCV to audit all three transparently.

### 2. Where did I get stuck?
Thin Solana pools frequently experience multi-minute periods with zero trades, leaving gaps in 1-minute `/ohlcv/minute` series that misaligned swap transaction timestamps against TWAP benchmarks. Second, comparing a 4-bps concentrated pool against a 25-bps constant-product pool produced misleading fee APR numbers until explicit fee-tier bps, active-range assumptions, and Solana lamport fees were separated cleanly.

### 3. What helped me move forward?
Implementing a deterministic forward-fill continuity engine that flags synthetic drought candles in yellow on the chart and reports exact **Pool OHLCV Continuity %** fixed timestamp alignment to the exact UTC minute. Pairing live Solana RPC + API queries with a deterministic offline demo snapshot also ensured zero-friction instant verification.

### 4. What changed, and what can another builder learn?
- **Surface data continuity explicitly (`97.3% Pool OHLCV Continuity`)** instead of interpolating missing onchain bars silently.
- **Separate explicit LP + RPC fees from excess TWAP shortfall** so traders immediately distinguish normal pool fees from MEV sandwiching.
- **Deploy deterministic snapshot fallbacks on edge Workers** so demos stay fast and verifiable even under upstream API rate limits.

| Update | Date (UTC+7) | Video / Artifacts | Summary |
| :--- | :--- | :--- | :--- |
| **Race Update #1** | 2026-12-18 | `sol_gecko_sentinel_demo.mp4` (62s subtitled UI walkthrough) | 4-module live audit: Swap Execution & Slippage Auditor, Raydium/Orca/Meteora LP Backtester, Solana RWA & Perp Basis Monitor, and API & Survivorship Inspector |
