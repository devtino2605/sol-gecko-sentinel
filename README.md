# SolGecko Sentinel — Survivorship-Free Solana DEX Execution & LP Risk Engine

> **CoinGecko × Superteam Earn — `Long Tail: Trading & Financial Markets with CoinGecko Data`**
>
> Institutional-grade **Cloudflare Worker (`sol-gecko-sentinel`) + Interactive Dark-Mode Solana Quantitative Terminal + CLI** combining **CoinGecko Onchain & Derivatives APIs** with **Solana Mainnet JSON-RPC** (`jsonParsed` transaction balance-delta auditing and 1-click Phantom / Solflare `window.solana` wallet connect).
>
> *Data powered by [CoinGecko API](https://www.coingecko.com/en/api)*

---

## Visual Preview (`1280×800` Quantitative Terminal)

| Module A — Swap Execution & Hidden Slippage Auditor | Module B — Raydium / Orca / Meteora LP Backtester |
| --- | --- |
| ![Swap Execution Auditor](screenshots/01-execution-slippage-auditor.png) | ![LP Fee vs IL Backtester](screenshots/02-lp-fee-vs-il-backtester.png) |
| **Module C — Solana RWA & Perp Basis Monitor** | **1-Click Wallet Connect & Typed API Inspector** |
| ![RWA & Perp Basis Monitor](screenshots/03-rwa-perp-basis-monitor.png) | ![Wallet Connect & API Inspector](screenshots/04-wallet-connect-api-inspector.png) |

---

## Why SolGecko Sentinel? (Eliminating Survivorship Bias & Hidden Slippage on Solana)

Most retail DeFi dashboards fail institutional scrutiny on two fronts:

1. **Hidden Execution Shortfall & Sandwich Leakage**: DEX routers display quoted price impact at submission time, not realized post-settlement execution quality against concurrent market prints. **Module A** decodes actual Solana `preTokenBalances` / `postTokenBalances` + lamport fee deltas and benchmarks every fill timestamp against CoinGecko Onchain 1-minute pool OHLCV TWAP (`(O+H+L+C)/4`), decomposing total cost into **explicit LP + RPC fees** versus **hidden slippage / MEV sandwich leakage** in bps and USD.
2. **LP Survivorship Bias & Unstated Friction**: CoinGecko Onchain `/ohlcv/{timeframe}` skips zero-trade intervals by default (`include_empty_intervals=false`), and Solana liquidity routinely migrates across Orca Whirlpool / Meteora DLMM / Raydium pools. Dividing 24h volume by TVL or averaging only active swap candles artificially inflates LP fee APR on dying pools. **Module B** reconstructs synthetic zero-volume drought intervals (`0% fee accrual`), queries `include_inactive_source=true` to expose migrated pool traps, and prints **explicit fee tier, entry/exit slippage bps, active-liquidity competition discount, and rebalance drag** beside every projection.
3. **Tokenized RWA Off-Hours Dislocations & Perp Cash-and-Carry Basis**: **Module C** monitors Solana tokenized treasuries and equities (`USDY`, `SGOVx`, `TSLAx`, `NVDAx`, `SPYx`) for DEX-vs-NAV spreads and thin-pool price impact alongside CoinGecko `/derivatives` Solana perpetual funding & basis net of round-trip DEX + taker execution costs.

---

## Core Modules

### Module A — Solana Swap Execution-Quality & Hidden Slippage Auditor
- Accepts any **32-byte Solana Base58 wallet address** or **64-byte Ed25519 transaction signature** (cryptographically decoded to exact byte lengths) plus **1-click Phantom / Solflare (`window.solana` / `window.solflare`)** pairing.
- Matches each swap's Unix `blockTime` to CoinGecko 1-minute pool OHLCV candles (`/onchain/networks/solana/pools/{address}/ohlcv/minute`), computing side-aware Implementation Shortfall:
  - **BUY**: $\text{Shortfall}_{\text{bps}} = \frac{P_{\text{exec}} - P_{\text{TWAP,1m}}}{P_{\text{TWAP,1m}}} \times 10{,}000$
  - **SELL**: $\text{Shortfall}_{\text{bps}} = \frac{P_{\text{TWAP,1m}} - P_{\text{exec}}}{P_{\text{TWAP,1m}}} \times 10{,}000$
- Flags fills sweeping outside the 1-minute candle `[low, high]` envelope or exceeding `+35 bps` net of pool fees as `MEV_SANDWICH_ALERT`.

### Module B — Raydium / Orca / Meteora LP Fee-vs-Impermanent-Loss Planner & Backtester
- Compares real Solana pools (`Orca Whirlpool 4bps & 30bps`, `Meteora DLMM Bin Step 4 & 10`, `Raydium Standard AMM V4 25bps`) for `SOL/USDC`, `JUP/USDC`, `JLP/USDC`, or any custom SPL mint.
- Models exact **Uniswap v3 / Whirlpool Concentrated Liquidity Impermanent Loss** across all three price regimes ($P_1 \le P_a$, $P_a < P_1 < P_b$, $P_1 \ge P_b$) against constant-product Full-Range AMM IL:
  $$\text{IL}_{\text{full}}(k) = \frac{2\sqrt{k}}{1+k} - 1, \qquad \text{IL}_{\text{CLMM}}(P_1; P_0, P_a, P_b) = \frac{V_{\text{LP}}(P_1)}{x_0 P_1 + y_0} - 1$$
- Displays explicit model assumptions (`LP Fee Tier`, `Entry/Exit Slippage bps`, `CLMM Active-Liquidity Competition Factor`, `Estimated Rebalance Count`, `Realized Annualized Volatility`) right next to every output.

### Module C — Solana RWA / Tokenized-Asset & Perp Basis Monitor
- Tracks real Solana RWA & xStock SPL mints (`USDY`, `SGOVx`, `TSLAx`, `NVDAx`, `SPYx`), flagging `OFF_HOURS_NAV_DISLOCATION` and `THIN_DEX_LIQUIDITY_ALERT` based on live reserve depth and simulated notional swap impact.
- Integrates CoinGecko `/api/v3/derivatives` perpetual tickers (`SOL-PERP`, `JUP-PERP`, `JTO-PERP`, `PYTH-PERP`) to calculate annualized funding APR and **30-day amortized net cash-and-carry APR/USD** after deducting Solana spot DEX + perp taker fees.

---

## How CoinGecko API is Used

All CoinGecko requests live in [`src/providers.js`](src/providers.js) with **zero hardcoded API keys**:

| CoinGecko Endpoint | Module | Purpose in SolGecko Sentinel |
| --- | --- | --- |
| `GET /api/v3/onchain/networks/solana/pools/{pool}/ohlcv/minute` | Module A | Fetches 1-minute pool candlesticks (`[ts, open, high, low, close, volume]`) to compute minute TWAP benchmarks and detect zero-volume drought gaps around Solana swap fills. |
| `GET /api/v3/onchain/networks/solana/tokens/{mint}/pools?include=base_token,quote_token,dex&include_inactive_source=true` | Module A & B | Discovers active **and** inactive/migrated Raydium, Orca Whirlpool, and Meteora DLMM pools (`reserve_in_usd`, `volume_usd.h24`, `transactions.h24`) to prevent survivorship bias. |
| `GET /api/v3/onchain/networks/solana/pools/{pool}/ohlcv/hour` | Module B | Computes realized annualized log-return volatility, historical range-breach counts, and survivorship-adjusted active fee-earning time-in-range. |
| `GET /api/v3/simple/token_price/solana?contract_addresses={mints}&vs_currencies=usd` | Module A & C | Resolves USD reference prices for Solana SPL base/quote swap legs and tokenized RWA mints (`USDY`, `SGOVx`, `TSLAx`, `NVDAx`, `SPYx`). |
| `GET /api/v3/derivatives?coin_ids=solana,jupiter-exchange-solana,jito-governance-token,pyth-network&contract_type=perpetual` | Module C | Streams perpetual mark price, underlying spot index, basis spread, 8h funding rate, and open interest for cash-and-carry divergence alerts. |

- **Authentication & Graceful Fallback**: Runs out-of-the-box against CoinGecko's keyless public Demo endpoints, and automatically attaches `x-cg-demo-api-key` (when `CG_API_TIER=demo`) or `x-cg-pro-api-key` against `https://pro-api.coingecko.com/api/v3` (when `CG_API_TIER=pro`) if `CG_API_KEY` is provided via `.env` or Cloudflare Worker Secrets. When offline (`SOLGECKO_OFFLINE=1`) or rate-limited (`HTTP 429`), the engine seamlessly falls back to deterministic, clearly badged `DEMO SNAPSHOT` fixtures (`dataMode: "DEMO_SNAPSHOT"` vs `"LIVE_COINGECKO_SOLANA_RPC"`).
- **Official Brand Attribution Compliance**: Every UI view (both top header and persistent footer), every CLI report, and every JSON API response displays `"Data powered by CoinGecko API"` linking to `https://www.coingecko.com/en/api`.

---

## How Solana is Used

1. **Cryptographic Base58 Address & Signature Validation (`src/math.js`)**: Pure zero-dependency Base58 codec verifying exact **32-byte** Solana public keys/mints/pools and **64-byte** Ed25519 transaction signatures (rejecting malformed strings with structured `HTTP 400` responses).
2. **Live Solana JSON-RPC Transaction Auditing (`src/providers.js` & `src/math.js`)**: Queries `getSignaturesForAddress` and `getTransaction` (`encoding: "jsonParsed"`, `maxSupportedTransactionVersion: 0`), computing exact signer SPL token balance deltas (`preTokenBalances` vs `postTokenBalances`) plus native SOL lamport deltas and network fees (`meta.fee`).
3. **1-Click Phantom & Solflare Wallet Connect (`src/ui.js`)**: Pairs directly with `window.solana` (Phantom) or `window.solflare` in the browser to populate and audit the connected user's Solana public key in one click, with verified institutional/retail sample wallets available when testing without a browser extension.
4. **Verified Mainnet SPL Mints & DEX Pool Addresses (`src/fixtures.js`)**:
   - Tokens: `SOL` (`So11111111111111111111111111111111111111112`), `USDC` (`EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`), `JUP` (`JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN`), `JLP` (`27G8MtK7VtTcCHkpASjSDdkWWYfoqT6ggEuKidVJidD4`), `USDY` (`A1KLoBrKBde8Ty9qtNQUtq3C2ortoC3u7twggz7sEto6`), `SGOVx` (`XsYD72ntjj7ZwoFDZCDmN2gamTcLpnywqvG7PQN5vCN`), `TSLAx` (`XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB`), `NVDAx` (`Xsc9qvGR1efVDFGLrVsmkzv3qi45LTBjeUKSPmx9qEh`), `SPYx` (`XsoCS1TfEyfFhfvj8EtZ528L3CaKBDBRqRapnBbDF2W`).
   - Pools: Orca Whirlpool `SOL/USDC 4bps` (`Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE`), Meteora DLMM `SOL/USDC Bin 4` (`5rCf1DM8LjKTw4YqhnoLcngyZYeNnQqztScTogYHAS6`), Meteora DLMM `SOL/USDC Bin 10` (`BGm1tav58oGcsQJehL9WXBFXF7D27vZsKefj4xJKD5Y`), Raydium V4 `SOL/USDC 25bps` (`58oQChx4yWmvKdwLLZzBi4ChoCc2fqCUWBkwMihLYQo2`), Orca Legacy `30bps` (`HJPjoWUrhoZzkNfRpHuieeFk9WcZWjwy6PBjZ81ngndJ`).

---

## Quick Start & Verification

### Prerequisites
- **Node.js `>= 18.0.0`** (Zero `npm install` runtime dependencies required!)

### 1. Configure Environment (Optional)
```bash
cp .env.example .env
# Optional: add CG_API_KEY=<your_demo_or_pro_key> and custom SOLANA_RPC_URL
# Leave CG_API_KEY blank for keyless CoinGecko Demo API + automatic snapshot fallback!
```

### 2. Run the Full Automated Verification Suite (`15/15` Tests)
```bash
npm test
# Equivalent to: SOLGECKO_OFFLINE=1 node --test test/sentinel.test.mjs
```

### 3. Start the Web Terminal & JSON API Locally
```bash
npm start
# Opens http://127.0.0.1:8787 (serves UI at GET / and JSON routes under /api/*)
```

### 4. Run the Quantitative CLI (`bin/sentinel-cli.mjs`)
```bash
# Audit Solana swap execution shortfall & hidden MEV slippage
node bin/sentinel-cli.mjs audit

# Compare Raydium / Orca / Meteora pools with ±15% concentrated range on $10,000 capital
node bin/sentinel-cli.mjs lp --token SOL --capital 10000 --range-pct 15 --days 14 --slippage-bps 8

# Monitor Solana Tokenized RWAs & Perp Funding/Basis at $25,000 notional
node bin/sentinel-cli.mjs rwa --notional 25000
```

### 5. Deploy to Cloudflare Workers (`wrangler.toml`)
```bash
# Local Worker runtime preview
npx wrangler dev

# Optional: configure CoinGecko API key securely via Worker Secrets (never in wrangler.toml)
npx wrangler secret put CG_API_KEY

# Deploy globally
npx wrangler deploy
```

### 6. Regenerate 1280×800 Headless Chromium Screenshots
```bash
npm run screenshots
# Runs 100% offline against localhost and writes 4 verified 1280x800 PNGs into screenshots/
```

---

## Typed HTTP JSON API Reference

| Route | Description |
| --- | --- |
| `GET /` | Self-contained Dark-Mode Solana Quantitative Terminal Web App |
| `GET /api/health` | Runtime mode (`DEMO_SNAPSHOT` vs `LIVE_WITH_SNAPSHOT_FALLBACK`), tier, and CoinGecko attribution |
| `GET /api/pools?token=SOL&includeInactive=true` | Top Solana pools for token mint/symbol with survivorship inactive-pool tagging |
| `GET /api/lp-backtest?token=SOL&capital=10000&rangePct=15&horizonDays=14&slippageBps=8` | Multi-venue Concentrated vs Full-Range Fee-vs-IL historical OHLCV backtest + payoff curve |
| `GET /api/execution-audit?target=<wallet_or_tx_sig>` | Wallet or transaction swap shortfall & hidden slippage audit vs CoinGecko 1m OHLCV |
| `GET /api/rwa-basis?notional=25000` | Solana RWA DEX-vs-NAV dislocation & CoinGecko Derivatives perp funding/basis monitor |

---

## License & Attribution

- Licensed under the [MIT License](LICENSE).
- Market, pool OHLCV, token price, and derivatives funding/basis data: **[Data powered by CoinGecko API](https://www.coingecko.com/en/api)**.
