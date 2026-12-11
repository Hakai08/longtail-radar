# 🛰 LongTail Radar

**AI-Powered Solana Long-Tail Token Intelligence & Discovery Terminal** — find
under-the-radar Solana pools before they trend, score them for rug risk, and swap
in one click.

Built for the CoinGecko x Superteam **"Long Tail" Hackathon** (AI Agents / Analytics track).

## One-line pitch

> A dark institutional terminal that scans Solana's long tail — GeckoTerminal
> trending + new pools, cross-referenced with CoinGecko — scores every pool for
> liquidity depth, volume velocity, buy/sell pressure and pool age with a
> deterministic alpha engine, screens in natural language via an AI agent, and
> reads your Phantom/Solflare wallet with 1-click Jupiter swaps.

## CoinGecko API role

| Source | Endpoint | Used for |
| --- | --- | --- |
| GeckoTerminal (CoinGecko onchain) | `/networks/solana/trending_pools`, `/networks/solana/new_pools` | Live long-tail pool discovery (volume, liquidity, FDV, buy/sell txns, pool age) |
| GeckoTerminal (CoinGecko onchain) | `/networks/solana/pools/{addr}/ohlcv/hour` | 168h hourly OHLCV price + volume charts |
| CoinGecko | `/onchain/networks/solana/tokens/{mint}` | Cross-reference of base-token mints (detail view + wallet holdings) |
| CoinGecko | `/simple/price?ids=solana` | SOL spot price for the portfolio panel |

All third-party calls happen **inside Next.js API routes with server-side TTL
caching** (`src/lib/cache.ts`), so the browser makes zero cross-origin requests —
no CORS errors, instant repeat loads.

- `COINGECKO_API_KEY` (optional) — sent as `x-cg-demo-api-key`; without it the
  free public API is used automatically.

## AI Agent — always works, keys optional

`POST /api/agent` accepts natural language, e.g.
*"Find under-the-radar Solana tokens with >$500k 24h volume and low FDV"* or
*"Analyze rug risk & liquidity score"*.

1. If `OPENAI_API_KEY` is set (any OpenAI-compatible endpoint via
   `OPENAI_BASE_URL` / `OPENAI_MODEL`), the query is converted to strict JSON
   screen filters by an LLM.
2. Otherwise — or on any LLM failure/timeout — the **deterministic keyword
   engine** (`src/lib/agent.ts`) parses thresholds, and the **deterministic
   scoring engine** (`src/lib/scoring.ts`) ranks results:
   Liquidity/MCap depth · 24h volume velocity · buy/sell pressure · pool age ·
   FDV sanity → 0–100 score, verdict (`PRIME / SOLID / WATCH / DUST`) and
   rug-risk flags (`THIN LIQUIDITY`, `SELL PRESSURE`, `FDV STRETCHED`, `FRESH POOL`).

So the agent **always answers live in demos, even with zero paid keys**.

## Solana integration

- `@solana/wallet-adapter-react` + `@solana/wallet-adapter-react-ui` with
  **Phantom** and **Solflare** adapters.
- Connected wallets show live **SOL + SPL token holdings** read directly from
  Solana public RPC (`getBalance`, `getParsedTokenAccountsByOwner`).
- Holdings are cross-referenced with CoinGecko data and scored by the long-tail
  engine; every asset has a **1-click Jupiter swap link** (`jup.ag/swap/SOL-<mint>`).

## Routes

| Route | Purpose |
| --- | --- |
| `GET /api/tokens` | Scored trending + new Solana pools (30s cache) |
| `GET /api/tokens/[address]` | Pool detail + 168h OHLCV + CoinGecko cross-ref (60s cache) |
| `POST /api/agent` | NL screener `{ query }` → filters + ranked pools |
| `GET /api/price` | Cached SOL/USD spot |

## Local setup

```bash
npm install
cp .env.example .env.local   # optional — everything works with no keys
npm run dev                  # http://localhost:3000
```

Scripts: `npm run build`, `npm run lint`, `npm run typecheck`.

## Deploy to Vercel

```bash
npx vercel            # or push the repo and import it at vercel.com/new
```

Set env vars in the Vercel project settings (all optional):
`COINGECKO_API_KEY`, `OPENAI_API_KEY`, `OPENAI_BASE_URL`, `OPENAI_MODEL`,
`NEXT_PUBLIC_SOLANA_RPC`.

> Not financial advice. Long-tail tokens are extremely high risk — the flags are
> heuristics, not guarantees.
