"use client";

import { useState } from "react";
import { Bot, Loader2, Sparkles } from "lucide-react";
import { VERDICT_STYLES } from "@/lib/scoring";
import { fmtUsd } from "@/lib/format";
import type { ScreenFilters } from "@/lib/agent";
import type { RadarToken } from "@/lib/geckoterminal";

const PRESETS = [
  "Find under-the-radar Solana tokens with >$500k 24h volume and low FDV",
  "Analyze rug risk & liquidity score for trending pools",
  "Show fresh pools with strong buy pressure",
];

type AgentResponse = {
  filters: ScreenFilters;
  total: number;
  results: RadarToken[];
};

export function AgentPanel({ onSelect }: { onSelect: (address: string) => void }) {
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AgentResponse | null>(null);

  async function run(q: string) {
    if (!q.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ query: q }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      setResult((await res.json()) as AgentResponse);
    } catch (e) {
      setError(String((e as Error)?.message ?? e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="rounded-lg border border-line bg-panel p-4">
      <div className="flex items-center gap-2">
        <Bot className="h-4 w-4 text-cyan" />
        <h2 className="font-mono text-xs font-bold uppercase tracking-widest text-ink">
          Agent Alpha Screener
        </h2>
        {result && (
          <span className="ml-auto rounded border border-line px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-fog">
            {result.filters.engine === "llm" ? "LLM" : "DETERMINISTIC"}
          </span>
        )}
      </div>

      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(input);
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="e.g. low FDV gems with deep liquidity…"
          className="min-w-0 flex-1 rounded-md border border-line bg-obsidian px-3 py-2 font-mono text-xs text-ink placeholder:text-fog/60 focus:border-cyan-500/50 focus:outline-none"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
          aria-label="Run screener"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        </button>
      </form>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <button
            key={p}
            onClick={() => {
              setInput(p);
              void run(p);
            }}
            className="rounded-full border border-line px-2.5 py-1 text-left font-mono text-[10px] text-fog transition-colors hover:border-cyan-500/40 hover:text-cyan-300"
          >
            {p.length > 42 ? `${p.slice(0, 42)}…` : p}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-3 rounded border border-rose-500/30 bg-rose-500/10 p-2.5 font-mono text-xs text-rose-300">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-3">
          <div className="flex flex-wrap gap-1.5">
            {result.filters.minLiquidityUsd ? (
              <Chip>LIQ ≥ {fmtUsd(result.filters.minLiquidityUsd)}</Chip>
            ) : null}
            {result.filters.minVolume24hUsd ? (
              <Chip>VOL ≥ {fmtUsd(result.filters.minVolume24hUsd)}</Chip>
            ) : null}
            {result.filters.maxFdvUsd ? <Chip>FDV ≤ {fmtUsd(result.filters.maxFdvUsd)}</Chip> : null}
            {result.filters.maxAgeHours ? <Chip>AGE ≤ {result.filters.maxAgeHours}h</Chip> : null}
            <Chip>SORT: {result.filters.sort.toUpperCase()}</Chip>
          </div>
          <div className="mt-2 font-mono text-[10px] text-fog">
            {result.results.length} of {result.total} pools matched
          </div>
          <ul className="mt-2 space-y-1.5">
            {result.results.map((t) => (
              <li key={t.id}>
                <button
                  onClick={() => onSelect(t.address)}
                  className="flex w-full items-center gap-2 rounded-md border border-line bg-obsidian px-2.5 py-2 text-left transition-colors hover:border-cyan-500/40"
                >
                  <span className="font-mono text-xs text-ink">{t.baseToken.symbol}</span>
                  <span className="font-mono text-[10px] text-fog">/{t.quoteToken.symbol}</span>
                  <span
                    className={`ml-auto rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold ${VERDICT_STYLES[t.score.verdict]}`}
                  >
                    {t.score.total}
                  </span>
                  <span className="tnum w-14 text-right font-mono text-[10px] text-fog">
                    {fmtUsd(t.volumeUsd24h)}
                  </span>
                </button>
              </li>
            ))}
            {result.results.length === 0 && (
              <li className="rounded-md border border-line bg-obsidian px-2.5 py-3 font-mono text-[11px] text-fog">
                No match — loosen thresholds.
              </li>
            )}
          </ul>
        </div>
      )}
    </section>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded border border-line bg-obsidian px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-fog">
      {children}
    </span>
  );
}
