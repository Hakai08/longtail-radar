import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { applyScreenFilters, parseScreenQuery, type ScreenFilters } from "@/lib/agent";
import { fetchPools } from "@/lib/geckoterminal";

export const dynamic = "force-dynamic";

type PoolsResponse = Awaited<ReturnType<typeof fetchPools>>;

async function loadTokens(): Promise<PoolsResponse> {
  return cached("radar:agent:tokens", 30_000, async () => {
    const [trending, fresh] = await Promise.all([
      fetchPools("trending_pools").catch(() => []),
      fetchPools("new_pools").catch(() => []),
    ]);
    const map = new Map<string, PoolsResponse[number]>();
    for (const t of [...trending, ...fresh]) {
      const prev = map.get(t.id);
      map.set(t.id, prev ? { ...t, trending: true, isNew: prev.isNew || t.isNew } : t);
    }
    return [...map.values()];
  });
}

/**
 * POST /api/agent — the AI alpha screener. Body: { query: string }.
 * Uses an OpenAI-compatible endpoint when configured, otherwise the
 * deterministic keyword engine — either way it returns ranked live results.
 */
export async function POST(req: Request) {
  let query = "";
  try {
    const body = (await req.json()) as { query?: unknown };
    query = typeof body?.query === "string" ? body.query : "";
  } catch {
    query = "";
  }
  if (!query.trim()) {
    return NextResponse.json({ error: "query required" }, { status: 400 });
  }
  const filters: ScreenFilters = await parseScreenQuery(query);
  const tokens = await loadTokens();
  const results = applyScreenFilters(tokens, filters);
  return NextResponse.json({
    query,
    filters,
    total: tokens.length,
    results: results.slice(0, 8),
  });
}
