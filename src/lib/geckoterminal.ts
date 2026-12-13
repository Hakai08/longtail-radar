import { cgTokenOnchain, type CgToken } from "./coingecko";
import { scorePool, type PoolScore } from "./scoring";

const GT_BASE = "https://api.geckoterminal.com/api/v2";
const INCLUDE = "include=base_token,quote_token,dex";

export type RadarToken = {
  id: string;
  address: string;
  name: string;
  dex: string;
  priceUsd: number | null;
  priceChange24h: number | null;
  volumeUsd24h: number | null;
  reserveUsd: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  buys24h: number | null;
  sells24h: number | null;
  baseToken: { address: string; symbol: string; name: string };
  quoteToken: { address: string; symbol: string };
  poolCreatedAt: string | null;
  trending: boolean;
  isNew: boolean;
  score: PoolScore;
};

type GTPool = {
  id: string;
  attributes: {
    address?: string;
    name?: string;
    base_token_price_usd?: string | number | null;
    quote_token_price_usd?: string | number | null;
    reserve_in_usd?: string | number | null;
    fdv_usd?: string | number | null;
    market_cap_usd?: string | number | null;
    price_change_percentage?: { h24?: number | string | null } | null;
    transactions?: {
      h24?: { buys?: number; sells?: number; buyers?: number; sellers?: number } | null;
    } | null;
    volume_usd?: { h24?: number | null } | null;
    pool_created_at?: string | null;
  };
  relationships?: {
    base_token?: { data?: { id?: string } | null } | null;
    quote_token?: { data?: { id?: string } | null } | null;
    dex?: { data?: { id?: string } | null } | null;
  } | null;
};

type GTIncluded = {
  id: string;
  type: string;
  attributes?: { address?: string; symbol?: string; name?: string } | null;
};

function toNum(v: string | number | null | undefined): number | null {
  if (v == null) return null;
  const n = typeof v === "string" ? parseFloat(v) : v;
  return Number.isFinite(n) ? n : null;
}

function mapPools(
  json: { data?: GTPool[] | null; included?: GTIncluded[] | null } | null,
  kind: "trending" | "new",
): RadarToken[] {
  const data = json?.data ?? [];
  const included = json?.included ?? [];
  const tokens = new Map<string, GTIncluded>();
  const dexes = new Map<string, GTIncluded>();
  for (const inc of included) {
    if (inc.type === "token") tokens.set(inc.id, inc);
    if (inc.type === "dex") dexes.set(inc.id, inc);
  }
  return data
    .map((p) => {
      const a = p.attributes ?? {};
      const rel = p.relationships ?? {};
      const baseId = rel.base_token?.data?.id;
      const quoteId = rel.quote_token?.data?.id;
      const dexId = rel.dex?.data?.id;
      const baseInc = baseId ? tokens.get(baseId) : undefined;
      const quoteInc = quoteId ? tokens.get(quoteId) : undefined;
      const reserveUsd = toNum(a.reserve_in_usd);
      const volumeUsd24h = toNum(a.volume_usd?.h24);
      const fdvUsd = toNum(a.fdv_usd);
      const buys24h = a.transactions?.h24?.buys ?? null;
      const sells24h = a.transactions?.h24?.sells ?? null;
      const token: RadarToken = {
        id: p.id,
        address: a.address ?? p.id.replace(/^solana_/, ""),
        name: a.name ?? "Unknown pair",
        dex: (dexId ? dexes.get(dexId)?.attributes?.name : undefined) ?? "—",
        priceUsd: toNum(a.base_token_price_usd),
        priceChange24h: toNum(a.price_change_percentage?.h24),
        volumeUsd24h,
        reserveUsd,
        fdvUsd,
        marketCapUsd: toNum(a.market_cap_usd),
        buys24h,
        sells24h,
        baseToken: {
          address: baseInc?.attributes?.address ?? "",
          symbol: baseInc?.attributes?.symbol ?? "—",
          name: baseInc?.attributes?.name ?? "—",
        },
        quoteToken: {
          address: quoteInc?.attributes?.address ?? "",
          symbol: quoteInc?.attributes?.symbol ?? "—",
        },
        poolCreatedAt: a.pool_created_at ?? null,
        trending: kind === "trending",
        isNew: kind === "new",
        score: scorePool({
          reserveUsd,
          volumeUsd24h,
          fdvUsd,
          buys24h,
          sells24h,
          priceChange24h: toNum(a.price_change_percentage?.h24),
          poolCreatedAt: a.pool_created_at ?? null,
        }),
      };
      return token;
    })
    .filter((t) => Boolean(t.baseToken.symbol && t.baseToken.symbol !== "—"));
}

const GT_HEADERS = {
  Accept: "application/json",
  "User-Agent": "LongTailRadar/1.0",
};

async function gtFetch(
  path: string,
): Promise<{ data?: GTPool[] | null; included?: GTIncluded[] | null } | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${GT_BASE}${path}`, { headers: GT_HEADERS });
      if (res.status === 429 && attempt === 0) {
        await new Promise((r) => setTimeout(r, 500));
        continue;
      }
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  }
  return null;
}

export async function fetchPools(
  kind: "trending_pools" | "new_pools",
): Promise<RadarToken[]> {
  const json = await gtFetch(`/networks/solana/${kind}?${INCLUDE}`);
  return mapPools(json, kind === "trending_pools" ? "trending" : "new");
}

export type PoolDetail = {
  pool: RadarToken;
  ohlcv: [number, number, number, number, number, number][];
  coingecko: CgToken | null;
};

export async function fetchPoolDetail(address: string): Promise<PoolDetail | null> {
  const [poolJson, ohlcvJson] = await Promise.all([
    gtFetch(`/networks/solana/pools/${encodeURIComponent(address)}?${INCLUDE}`),
    (async () => {
      try {
        const res = await fetch(
          `${GT_BASE}/networks/solana/pools/${encodeURIComponent(address)}/ohlcv/hour?aggregate=1&limit=168&currency=usd`,
          { headers: GT_HEADERS },
        );
        if (!res.ok) return null;
        return await res.json();
      } catch {
        return null;
      }
    })(),
  ]);
  if (!poolJson?.data) return null;
  // Single-pool endpoint returns `data` as an object, list endpoints as an array.
  const dataArr = Array.isArray(poolJson.data) ? poolJson.data : [poolJson.data];
  const single = mapPools(
    { data: dataArr, included: poolJson.included },
    "trending",
  )[0];
  if (!single) return null;
  const coingecko = await cgTokenOnchain(single.baseToken.address);
  const raw = (ohlcvJson?.data?.attributes?.ohlcv_list ?? []) as number[][];
  const ohlcv = raw
    .filter((r) => Array.isArray(r) && r.length >= 5)
    .map((r) => [r[0], r[1], r[2], r[3], r[4], r[5] ?? 0] as [number, number, number, number, number, number])
    .sort((x, y) => x[0] - y[0]);
  return { pool: single, ohlcv, coingecko };
}
