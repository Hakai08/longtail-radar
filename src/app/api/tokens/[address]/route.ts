import { NextResponse } from "next/server";
import { cacheGet, cached } from "@/lib/cache";
import { fetchPoolDetail, type RadarToken } from "@/lib/geckoterminal";

export const dynamic = "force-dynamic";

/** GET /api/tokens/[address] — pool detail + 168h hourly OHLCV, cached 60s. */
export async function GET(
  _req: Request,
  ctx: { params: Promise<{ address: string }> },
) {
  const { address } = await ctx.params;
  const detail = await cached(`radar:detail:${address}`, 60_000, () =>
    fetchPoolDetail(address),
  );
  if (detail) {
    return NextResponse.json(detail);
  }
  const listCache = cacheGet<{ tokens?: RadarToken[] }>("radar:tokens");
  const fallbackPool = listCache?.tokens?.find(
    (t) => t.address === address || t.id === `solana_${address}`,
  );
  if (fallbackPool) {
    return NextResponse.json({ pool: fallbackPool, ohlcv: [], coingecko: null });
  }
  return NextResponse.json({ error: "pool not found" }, { status: 404 });
}
