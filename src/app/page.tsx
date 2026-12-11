"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Search, Signal } from "lucide-react";
import { Header } from "@/components/header";
import { TokenTable } from "@/components/token-table";
import { TokenDetail } from "@/components/token-detail";
import { AgentPanel } from "@/components/agent-panel";
import { Holdings } from "@/components/holdings";
import { fmtUsd } from "@/lib/format";
import type { RadarToken } from "@/lib/geckoterminal";

type Verdict = "ALL" | "PRIME" | "SOLID" | "WATCH" | "DUST";
const VERDICTS: Verdict[] = ["ALL", "PRIME", "SOLID", "WATCH", "DUST"];

export default function Page() {
  const [tokens, setTokens] = useState<RadarToken[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [degraded, setDegraded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [solUsd, setSolUsd] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState<"score" | "volume" | "liquidity" | "fdv" | "new">("score");
  const [verdict, setVerdict] = useState<Verdict>("ALL");
  const [selected, setSelected] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/tokens", { cache: "no-store" });
      const j = (await res.json()) as {
        tokens: RadarToken[];
        updatedAt?: string;
        degraded?: boolean;
      };
      setTokens(j.tokens ?? []);
      setUpdatedAt(j.updatedAt ?? null);
      setDegraded(Boolean(j.degraded));
    } catch {
      setDegraded(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = setInterval(() => void load(), 30_000);
    return () => clearInterval(t);
  }, [load]);

  useEffect(() => {
    fetch("/api/price")
      .then((r) => r.json())
      .then((j: { solUsd?: number | null }) => setSolUsd(j.solUsd ?? null))
      .catch(() => undefined);
  }, []);

  const filtered = useMemo(() => {
    let out = tokens;
    const q = search.trim().toLowerCase();
    if (q) {
      out = out.filter(
        (t) =>
          t.name.toLowerCase().includes(q) ||
          t.baseToken.symbol.toLowerCase().includes(q) ||
          t.baseToken.address.toLowerCase().includes(q),
      );
    }
    if (verdict !== "ALL") out = out.filter((t) => t.score.verdict === verdict);
    const key = (t: RadarToken): number => {
      switch (sort) {
        case "volume":
          return t.volumeUsd24h ?? 0;
        case "liquidity":
          return t.reserveUsd ?? 0;
        case "fdv":
          return t.fdvUsd ?? 0;
        case "new":
          return t.poolCreatedAt ? new Date(t.poolCreatedAt).getTime() : 0;
        default:
          return t.score.total;
      }
    };
    return [...out].sort((a, b) => (sort === "fdv" ? key(a) - key(b) : key(b) - key(a)));
  }, [tokens, search, verdict, sort]);

  const stats = useMemo(() => {
    const liq = filtered.reduce((s, t) => s + (t.reserveUsd ?? 0), 0);
    const prime = filtered.filter((t) => t.score.verdict === "PRIME").length;
    const flagged = filtered.filter((t) => t.score.flags.length > 0).length;
    const avg = filtered.length
      ? Math.round(filtered.reduce((s, t) => s + t.score.total, 0) / filtered.length)
      : 0;
    return { liq, prime, flagged, avg };
  }, [filtered]);

  return (
    <div className="min-h-screen bg-obsidian text-ink">
      <Header onRefresh={() => void load()} loading={loading} />

      <main className="mx-auto max-w-[1400px] px-4 pb-16 pt-6">
        {/* stat strip */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          <StatCard label="POOLS TRACKED" value={String(filtered.length)} />
          <StatCard label="TOTAL LIQUIDITY" value={fmtUsd(stats.liq)} />
          <StatCard label="AVG SCORE" value={stats.avg ? `${stats.avg}` : "—"} />
          <StatCard label="PRIME PICKS" value={String(stats.prime)} tone="up" />
          <StatCard
            label={solUsd != null ? "SOL SPOT" : "FLAGGED"}
            value={solUsd != null ? fmtUsd(solUsd) : String(stats.flagged)}
            tone={solUsd != null ? undefined : "down"}
          />
        </div>

        {degraded && (
          <div className="mt-4 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 font-mono text-xs text-amber-300">
            Upstream feed unreachable right now — showing cached/empty set. Retry shortly.
          </div>
        )}

        <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <section>
            {/* controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fog" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search pair, symbol, mint…"
                  className="w-full rounded-md border border-line bg-panel py-2 pl-9 pr-3 font-mono text-xs text-ink placeholder:text-fog/60 focus:border-cyan-500/50 focus:outline-none"
                />
              </div>
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as typeof sort)}
                className="rounded-md border border-line bg-panel px-3 py-2 font-mono text-xs text-ink focus:border-cyan-500/50 focus:outline-none"
                aria-label="Sort"
              >
                <option value="score">SORT: SCORE</option>
                <option value="volume">SORT: VOLUME</option>
                <option value="liquidity">SORT: LIQUIDITY</option>
                <option value="fdv">SORT: FDV ↑</option>
                <option value="new">SORT: NEWEST</option>
              </select>
            </div>

            <div className="mt-3 flex flex-wrap gap-1.5">
              {VERDICTS.map((v) => (
                <button
                  key={v}
                  onClick={() => setVerdict(v)}
                  className={`rounded-full border px-3 py-1 font-mono text-[10px] tracking-wider transition-colors ${
                    verdict === v
                      ? "border-cyan-500/50 bg-cyan-500/10 text-cyan-300"
                      : "border-line text-fog hover:text-ink"
                  }`}
                >
                  {v}
                </button>
              ))}
              <span className="ml-auto hidden items-center gap-1.5 font-mono text-[10px] text-fog sm:flex">
                <Signal className="h-3 w-3" />
                {updatedAt ? `SYNCED ${new Date(updatedAt).toLocaleTimeString("en-US", { hour12: false })}` : "…"}
              </span>
            </div>

            <div className="mt-3">
              <TokenTable tokens={filtered} onSelect={(t) => setSelected(t.address)} loading={loading} />
            </div>

            <p className="mt-3 font-mono text-[10px] leading-relaxed text-fog">
              Long-tail score = Liquidity/MCap depth · 24h volume velocity · buy/sell pressure ·
              pool age · FDV sanity. Flags surface rug-risk patterns. Data: CoinGecko x GeckoTerminal
              onchain Solana API, cached server-side.
            </p>
          </section>

          <aside className="space-y-6">
            <AgentPanel onSelect={(address) => setSelected(address)} />
            <Holdings tokens={tokens} solUsd={solUsd} />
          </aside>
        </div>
      </main>

      <TokenDetail address={selected} onClose={() => setSelected(null)} />
    </div>
  );
}

function StatCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "up" | "down";
}) {
  return (
    <div className="rounded-lg border border-line bg-panel p-3">
      <div className="font-mono text-[9px] uppercase tracking-widest text-fog">{label}</div>
      <div
        className={`tnum mt-1 font-mono text-lg font-bold ${
          tone === "up" ? "text-emerald-400" : tone === "down" ? "text-rose-400" : "text-ink"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
