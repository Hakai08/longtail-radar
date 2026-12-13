import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RPCS = [
  process.env.SOLANA_RPC_URL?.trim(),
  "https://solana-rpc.publicnode.com",
  "https://api.mainnet-beta.solana.com",
].filter((u): u is string => Boolean(u));

/**
 * POST /api/rpc — server-side Solana JSON-RPC proxy so browser clients
 * never hit api.mainnet-beta.solana.com 403 origin blocks.
 */
export async function POST(req: Request) {
  const body = await req.text();
  for (const rpc of RPCS) {
    try {
      const res = await fetch(rpc, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) continue;
      const text = await res.text();
      return new NextResponse(text, {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    } catch {
      continue;
    }
  }
  return NextResponse.json(
    { jsonrpc: "2.0", error: { code: -32000, message: "All Solana RPCs failed" }, id: null },
    { status: 502 },
  );
}
