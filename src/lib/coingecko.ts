import { cached } from "./cache";

const CG_BASE = "https://api.coingecko.com/api/v3";
const GT_BASE = "https://api.geckoterminal.com/api/v2";

/** Optional CoinGecko demo/pro key. Without it the free public API is used. */
const KEY = process.env.COINGECKO_API_KEY?.trim();
const BASE_HEADERS: Record<string, string> = {
  Accept: "application/json",
  "User-Agent": "LongTailRadar/1.0",
};
const HEADERS: Record<string, string> = KEY
  ? { ...BASE_HEADERS, "x-cg-demo-api-key": KEY }
  : BASE_HEADERS;

function num(x: unknown): number | null {
  const n = typeof x === "string" ? parseFloat(x) : typeof x === "number" ? x : NaN;
  return Number.isFinite(n) ? n : null;
}

export type CgToken = {
  mint: string;
  name: string | null;
  symbol: string | null;
  priceUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  volume24hUsd: number | null;
  liquidityUsd: number | null;
  priceChange24h: number | null;
};

/**
 * Resolve a Solana mint's CoinGecko coin id via GeckoTerminal metadata
 * (free, no key). Null when the token is too long-tail to be mapped.
 */
async function gtCoingeckoId(mint: string): Promise<string | null> {
  return cached(`gt:coinid:${mint}`, 300_000, async () => {
    try {
      const res = await fetch(
        `${GT_BASE}/networks/solana/tokens/${encodeURIComponent(mint)}`,
        { headers: BASE_HEADERS },
      );
      if (!res.ok) return null;
      const j = (await res.json()) as {
        data?: { attributes?: { coingecko_coin_id?: string | null } | null };
      };
      const id = j?.data?.attributes?.coingecko_coin_id;
      return typeof id === "string" && id.length > 0 ? id : null;
    } catch {
      return null;
    }
  });
}

/**
 * CoinGecko cross-reference for a Solana mint.
 * 1) Paid/ready path: the onchain token endpoint (needs COINGECKO_API_KEY).
 * 2) Free public fallback: GeckoTerminal's coingecko_coin_id mapped through
 *    the free /simple/price endpoint.
 * Cached 2 min; failures return null so the UI never hangs on it.
 */
export async function cgTokenOnchain(mint: string): Promise<CgToken | null> {
  return cached(`cg:token:${mint}`, 120_000, async () => {
    if (!mint) return null;
    // Path 1 — direct onchain API (key-gated on the free tier).
    try {
      const res = await fetch(
        `${CG_BASE}/onchain/networks/solana/tokens/${encodeURIComponent(mint)}`,
        { headers: HEADERS },
      );
      if (res.ok) {
        const j = await res.json();
        const d = j?.data?.attributes;
        if (d) {
          return {
            mint,
            name: d.name ?? null,
            symbol: d.symbol ?? null,
            priceUsd: num(d.price_usd),
            fdvUsd: num(d.fdv_usd),
            marketCapUsd: num(d.market_cap_usd),
            volume24hUsd: num(d.volume_usd?.h24),
            liquidityUsd: num(d.liquidity_usd?.usd),
            priceChange24h: num(d.price_change_percentage?.h24),
          };
        }
      }
    } catch {
      // fall through to the free path
    }
    // Path 2 — free public fallback via GeckoTerminal's coin id mapping.
    const coinId = await gtCoingeckoId(mint);
    if (!coinId) return null;
    try {
      const res = await fetch(
        `${CG_BASE}/simple/price?ids=${encodeURIComponent(coinId)}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`,
        { headers: BASE_HEADERS },
      );
      if (!res.ok) return null;
      const j = (await res.json()) as Record<string, Record<string, number | undefined>>;
      const d = j?.[coinId];
      if (!d) return null;
      const mc = num(d.usd_market_cap);
      return {
        mint,
        name: null,
        symbol: coinId.toUpperCase(),
        priceUsd: num(d.usd),
        fdvUsd: mc,
        marketCapUsd: mc,
        volume24hUsd: num(d.usd_24h_vol),
        liquidityUsd: null,
        priceChange24h: num(d.usd_24h_change),
      };
    } catch {
      return null;
    }
  });
}

export async function cgSolPrice(): Promise<{ priceUsd: number | null; change24h: number | null }> {
  return cached("cg:sol", 60_000, async () => {
    try {
      const res = await fetch(
        `${CG_BASE}/simple/price?ids=solana&vs_currencies=usd&include_24hr_change=true`,
        { headers: HEADERS },
      );
      if (!res.ok) return { priceUsd: null, change24h: null };
      const j = await res.json();
      return {
        priceUsd: j?.solana?.usd ?? null,
        change24h: j?.solana?.usd_24h_change ?? null,
      };
    } catch {
      return { priceUsd: null, change24h: null };
    }
  });
}
