"use client";

import { useEffect, useState } from "react";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { LAMPORTS_PER_SOL, PublicKey } from "@solana/web3.js";
import { ArrowUpRight, Wallet } from "lucide-react";
import { fmtPrice, fmtUsd, shortAddr } from "@/lib/format";
import { VERDICT_STYLES, type ScoreVerdict } from "@/lib/scoring";
import type { RadarToken } from "@/lib/geckoterminal";

const TOKEN_PROGRAM = new PublicKey("TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA");

type Holding = { mint: string; amount: number };

export function Holdings({
  tokens,
  solUsd,
}: {
  tokens: RadarToken[];
  solUsd: number | null;
}) {
  const { publicKey, connected } = useWallet();
  const { connection } = useConnection();
  const [sol, setSol] = useState<number | null>(null);
  const [holdings, setHoldings] = useState<Holding[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!publicKey || !connected) {
      setSol(null);
      setHoldings([]);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const lamports = await connection.getBalance(publicKey);
        const res = await connection.getParsedTokenAccountsByOwner(publicKey, {
          programId: TOKEN_PROGRAM,
        });
        if (!alive) return;
        setSol(lamports / LAMPORTS_PER_SOL);
        const rows: Holding[] = [];
        for (const { account } of res.value) {
          const parsed = (
            account.data as { parsed?: { info?: { mint?: string; tokenAmount?: { uiAmount?: number | null } } } }
          ).parsed?.info;
          const amount = parsed?.tokenAmount?.uiAmount ?? null;
          if (parsed?.mint && amount != null && amount > 0) {
            rows.push({ mint: parsed.mint, amount });
          }
        }
        rows.sort((a, b) => b.amount - a.amount);
        setHoldings(rows.slice(0, 8));
      } catch (e) {
        if (alive) setError(String((e as Error)?.message ?? e));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [publicKey, connected, connection]);

  if (!connected || !publicKey) {
    return (
      <section className="rounded-lg border border-line bg-panel p-4">
        <div className="flex items-center gap-2">
          <Wallet className="h-4 w-4 text-cyan" />
          <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-ink">
            Portfolio Radar
          </h2>
        </div>
        <p className="mt-3 font-mono text-[11px] leading-relaxed text-fog">
          Connect Phantom or Solflare to view live SOL + SPL holdings, cross-referenced
          with long-tail scores and 1-click Jupiter swaps.
        </p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-4">
      <div className="flex items-center gap-2">
        <Wallet className="h-4 w-4 text-cyan" />
        <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-ink">
          Portfolio Radar
        </h2>
        <span className="ml-auto font-mono text-[10px] text-fog">{shortAddr(publicKey.toBase58())}</span>
      </div>

      <div className="mt-3 rounded-md border border-line bg-obsidian p-3">
        <div className="flex items-baseline justify-between">
          <span className="font-mono text-xs text-fog">SOL</span>
          <span className="tnum font-mono text-sm font-bold text-ink">
            {sol == null ? "—" : sol.toFixed(4)}
          </span>
        </div>
        {sol != null && solUsd != null && (
          <div className="tnum mt-0.5 text-right font-mono text-[10px] text-fog">
            ≈ {fmtUsd(sol * solUsd)}
          </div>
        )}
      </div>

      {loading && (
        <div className="mt-3 font-mono text-[11px] text-fog">READING ACCOUNT VIA RPC…</div>
      )}
      {error && (
        <div className="mt-3 rounded border border-rose-500/30 bg-rose-500/10 p-2.5 font-mono text-[11px] text-rose-300">
          {error}
        </div>
      )}

      {holdings.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {holdings.map((h) => {
            const match = tokens.find((t) => t.baseToken.address === h.mint);
            const price = match?.priceUsd ?? null;
            const verdict = match?.score.verdict;
            return (
              <li
                key={h.mint}
                className="flex items-center gap-2 rounded-md border border-line bg-obsidian px-2.5 py-2"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs text-ink">
                    {match?.baseToken.symbol ?? shortAddr(h.mint, 4)}
                  </div>
                  <div className="tnum font-mono text-[10px] text-fog">
                    {h.amount < 0.001 ? h.amount.toExponential(2) : h.amount.toLocaleString(undefined, { maximumFractionDigits: 3 })}
                    {price != null ? ` · ${fmtPrice(price)}` : ""}
                  </div>
                </div>
                {verdict && (
                  <span
                    className={`ml-auto rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${VERDICT_STYLES[verdict as ScoreVerdict]}`}
                  >
                    {match?.score.total}
                  </span>
                )}
                <a
                  href={`https://jup.ag/swap?sell=So11111111111111111111111111111111111111112&buy=${h.mint}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-7 items-center gap-1 rounded border border-line px-2 font-mono text-[10px] text-fog transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
                  aria-label={`Swap ${h.mint} on Jupiter`}
                >
                  SWAP <ArrowUpRight className="h-3 w-3" />
                </a>
              </li>
            );
          })}
        </ul>
      )}
      {!loading && !error && holdings.length === 0 && (
        <div className="mt-3 font-mono text-[11px] text-fog">No SPL token balances found.</div>
      )}
    </section>
  );
}
