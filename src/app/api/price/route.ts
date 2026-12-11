import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { cgSolPrice } from "@/lib/coingecko";

export const dynamic = "force-dynamic";

/** GET /api/price — cached SOL/USD spot from CoinGecko for the wallet panel. */
export async function GET() {
  const sol = await cached("cg:sol-price", 60_000, cgSolPrice);
  return NextResponse.json({ solUsd: sol.priceUsd, solChange24h: sol.change24h });
}
