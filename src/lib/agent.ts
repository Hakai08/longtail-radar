import type { RadarToken } from "./geckoterminal";

export type ScreenFilters = {
  minLiquidityUsd?: number;
  minVolume24hUsd?: number;
  maxFdvUsd?: number;
  maxAgeHours?: number;
  sort: "score" | "volume" | "liquidity" | "new";
  engine: "llm" | "deterministic";
};

function parseAmount(numStr?: string, unitStr?: string): number | undefined {
  if (!numStr) return undefined;
  const n = parseFloat(numStr.replace(/[$,]/g, ""));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  const unit = (unitStr ?? "").toLowerCase();
  const k = unit === "k" ? 1e3 : unit === "m" ? 1e6 : unit === "b" ? 1e9 : 1;
  const usd = n * k;
  if (!Number.isFinite(usd) || usd <= 0) return undefined;
  return usd;
}

function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * Deterministic keyword screener — the fallback that guarantees the agent
 * ALWAYS answers, with or without an LLM key.
 */
export function screenFromKeywords(query: string): ScreenFilters {
  const q = query.toLowerCase();
  const f: ScreenFilters = { sort: "score", engine: "deterministic" };

  // ">$500k volume", "volume above 250k"
  const vol =
    q.match(/>\s*\$?\s*([\d,.]+)\s*(k|m|b)?\s*(24h\s*)?volume/) ??
    q.match(/volume\s*(?:above|over|>)\s*\$?\s*([\d,.]+)\s*(k|m|b)?/) ??
    q.match(/([\d,.]+)\s*(k|m|b)?\s*(?:24h\s+)?volume/);
  const minVol = parseAmount(vol?.[1], vol?.[2]);
  if (minVol) f.minVolume24hUsd = minVol;

  // "$500k 24h volume" without a comparator
  if (!minVol) {
    const v2 = q.match(/\$\s*([\d,.]+)\s*(k|m|b)?\s*(24h\s+)?volume/);
    const v = parseAmount(v2?.[1], v2?.[2]);
    if (v) f.minVolume24hUsd = v;
  }

  // "low fdv", "under $2m fdv"
  const fdv =
    q.match(/(?:fdv|fully diluted)[^$]{0,20}\$?\s*([\d,.]+)\s*(k|m|b)?/) ??
    q.match(/\$\s*([\d,.]+)\s*(k|m|b)?\s*(?:fdv|fully diluted)/);
  const maxFdv = parseAmount(fdv?.[1], fdv?.[2]);
  if (maxFdv) f.maxFdvUsd = maxFdv;
  else if (/(low|small)\s+(fdv|market cap|cap)/.test(q)) f.maxFdvUsd = 5_000_000;

  // "under-the-radar" — the core long-tail posture
  if (/under[-\s]?the[-\s]?radar|hidden gem|sleeper/.test(q)) {
    f.maxFdvUsd = Math.min(f.maxFdvUsd ?? 10_000_000, 10_000_000);
    f.minVolume24hUsd = Math.max(f.minVolume24hUsd ?? 0, 50_000);
    f.minLiquidityUsd = Math.max(f.minLiquidityUsd ?? 0, 25_000);
  }

  // ">$50k liquidity", "liquidity above 100k"
  const liq =
    q.match(/>\s*\$?\s*([\d,.]+)\s*(k|m|b)?\s*liquidity/) ??
    q.match(/liquidity\s*(?:above|over|>)\s*\$?\s*([\d,.]+)\s*(k|m|b)?/);
  const minLiq = parseAmount(liq?.[1], liq?.[2]);
  if (minLiq) f.minLiquidityUsd = minLiq;

  // freshness
  if (/fresh|just\s+launched|new(ly)?\s+(pool|launch|listed)/.test(q)) {
    f.maxAgeHours = 24;
    f.sort = "new";
  } else if (/new pools?|recent(ly)?\s+(launch|list)/.test(q)) {
    f.maxAgeHours = 72;
    f.sort = "new";
  }

  // rug risk / safety posture
  if (/rug|risk|safe|safety/.test(q)) {
    f.minLiquidityUsd = Math.max(f.minLiquidityUsd ?? 0, 25_000);
    f.sort = "score";
  }

  if (/highest?\s+volume|most\s+volume|by\s+volume/.test(q)) f.sort = "volume";
  if (/deepest?\s+liquidity|by\s+liquidity|most\s+liquid/.test(q)) f.sort = "liquidity";

  return f;
}

const LLM_SYSTEM = `You convert a user's crypto token screening request into JSON filters for a Solana long-tail token screener.
Return ONLY JSON matching: {"minLiquidityUsd": number|null, "minVolume24hUsd": number|null, "maxFdvUsd": number|null, "maxAgeHours": number|null, "sort": "score"|"volume"|"liquidity"|"new"}.
Numbers are USD. Use null when the user did not imply a threshold. "under-the-radar" implies maxFdvUsd<=10000000, minVolume24hUsd>=50000, minLiquidityUsd>=25000. "fresh"/"new pools" implies maxAgeHours<=24 or 72. Rug-risk or safety requests imply minLiquidityUsd>=25000 and sort "score".`;

/**
 * LLM-first filter extraction via any OpenAI-compatible endpoint, with the
 * deterministic engine as guaranteed fallback.
 */
export async function parseScreenQuery(query: string): Promise<ScreenFilters> {
  const fallback = screenFromKeywords(query);
  const key = process.env.OPENAI_API_KEY?.trim();
  if (!key) return fallback;
  try {
    const base = (process.env.OPENAI_BASE_URL?.trim() || "https://api.openai.com/v1").replace(/\/+$/, "");
    const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: LLM_SYSTEM },
          { role: "user", content: query },
        ],
      }),
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return fallback;
    const j = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const raw = JSON.parse(j?.choices?.[0]?.message?.content ?? "{}") as Record<string, unknown>;
    const num = (v: unknown, lo: number, hi: number): number | undefined => {
      const n = typeof v === "number" ? v : typeof v === "string" ? parseFloat(v) : NaN;
      return Number.isFinite(n) && n > 0 ? clamp(n, lo, hi) : undefined;
    };
    const sortRaw = typeof raw.sort === "string" ? raw.sort : "score";
    const sort = (["score", "volume", "liquidity", "new"] as const).includes(
      sortRaw as "score",
    )
      ? (sortRaw as ScreenFilters["sort"])
      : "score";
    const filters: ScreenFilters = {
      sort,
      engine: "llm",
      minLiquidityUsd: num(raw.minLiquidityUsd, 0, 1e9),
      minVolume24hUsd: num(raw.minVolume24hUsd, 0, 1e9),
      maxFdvUsd: num(raw.maxFdvUsd, 0, 1e11),
      maxAgeHours: num(raw.maxAgeHours, 0, 24 * 30),
    };
    // Keep the deterministic floor for safety-critical reads.
    if (fallback.minLiquidityUsd) {
      filters.minLiquidityUsd = Math.max(filters.minLiquidityUsd ?? 0, fallback.minLiquidityUsd);
    }
    return filters;
  } catch {
    return fallback;
  }
}

export function applyScreenFilters(tokens: RadarToken[], f: ScreenFilters): RadarToken[] {
  let out = tokens.slice();
  if (f.minLiquidityUsd) out = out.filter((t) => (t.reserveUsd ?? 0) >= f.minLiquidityUsd!);
  if (f.minVolume24hUsd) out = out.filter((t) => (t.volumeUsd24h ?? 0) >= f.minVolume24hUsd!);
  if (f.maxFdvUsd) out = out.filter((t) => (t.fdvUsd ?? 0) > 0 && (t.fdvUsd ?? 0) <= f.maxFdvUsd!);
  if (f.maxAgeHours) {
    const cutoff = Date.now() - f.maxAgeHours * 3_600_000;
    out = out.filter((t) => t.poolCreatedAt && new Date(t.poolCreatedAt).getTime() >= cutoff);
  }
  const key = (t: RadarToken): number => {
    switch (f.sort) {
      case "volume":
        return t.volumeUsd24h ?? 0;
      case "liquidity":
        return t.reserveUsd ?? 0;
      case "new":
        return t.poolCreatedAt ? new Date(t.poolCreatedAt).getTime() : 0;
      default:
        return t.score.total;
    }
  };
  return out.sort((a, b) => key(b) - key(a));
}
