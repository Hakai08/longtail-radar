import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { fetchPoolDetail } from "@/lib/geckoterminal";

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
  if (!detail) {
    return NextResponse.json({ error: "pool not found" }, { status: 404 });
  }
  return NextResponse.json(detail);
}
