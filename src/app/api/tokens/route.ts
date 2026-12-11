import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { fetchPools } from "@/lib/geckoterminal";

export const dynamic = "force-dynamic";

/**
 * GET /api/tokens — merged GeckoTerminal Solana trending + new pools, scored
 * server-side and cached 30s. The browser never calls third-party APIs, so
 * there are zero CORS errors and loads feel instant.
 */
export async function GET() {
  const { tokens, updatedAt, degraded } = await cached("radar:tokens", 30_000, async () => {
    const [trending, fresh] = await Promise.all([
      fetchPools("trending_pools").catch(() => []),
      fetchPools("new_pools").catch(() => []),
    ]);
    const map = new Map<string, (typeof trending)[number]>();
    for (const t of [...trending, ...fresh]) {
      const prev = map.get(t.id);
      map.set(t.id, prev ? { ...t, trending: true, isNew: prev.isNew || t.isNew } : t);
    }
    return {
      tokens: [...map.values()],
      updatedAt: new Date().toISOString(),
      degraded: trending.length === 0 && fresh.length === 0,
    };
  });
  return NextResponse.json({ tokens, updatedAt, degraded });
}
