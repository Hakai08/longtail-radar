"use client";

import { VERDICT_STYLES, type ScoreVerdict } from "@/lib/scoring";
import { fmtPct, fmtPrice, fmtUsd, timeAgo } from "@/lib/format";
import { ArrowUpRight } from "lucide-react";
import type { RadarToken } from "@/lib/geckoterminal";

const BAR_COLOR: Record<ScoreVerdict, string> = {
  PRIME: "bg-emerald-400",
  SOLID: "bg-cyan-400",
  WATCH: "bg-amber-400",
  DUST: "bg-rose-400",
};

export function TokenTable({
  tokens,
  onSelect,
  loading,
}: {
  tokens: RadarToken[];
  onSelect: (t: RadarToken) => void;
  loading: boolean;
}) {
  if (loading && tokens.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-panel p-8 text-center font-mono text-xs text-fog">
        SYNCING GECKOTERMINAL FEED…
      </div>
    );
  }
  if (tokens.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-panel p-8 text-center font-mono text-xs text-fog">
        NO POOLS MATCH — LOOSEN FILTERS
      </div>
    );
  }
  return (
    <div className="overflow-x-auto rounded-lg border border-line bg-panel">
      <table className="w-full min-w-[820px] text-left text-sm">
        <thead>
          <tr className="border-b border-line font-mono text-[10px] uppercase tracking-widest text-fog">
            <th className="px-3 py-2.5">#</th>
            <th className="px-3 py-2.5">Pair</th>
            <th className="px-3 py-2.5 text-right">Price</th>
            <th className="px-3 py-2.5 text-right">24H</th>
            <th className="px-3 py-2.5 text-right">Vol 24H</th>
            <th className="px-3 py-2.5 text-right">Liquidity</th>
            <th className="px-3 py-2.5 text-right">FDV</th>
            <th className="px-3 py-2.5 text-right">Age</th>
            <th className="px-3 py-2.5 text-right">Score</th>
            <th className="px-3 py-2.5">Verdict</th>
            <th className="px-3 py-2.5" />
          </tr>
        </thead>
        <tbody className={`transition-opacity ${loading ? "opacity-60" : ""}`}>
          {tokens.map((t, i) => {
            const change = t.priceChange24h ?? 0;
            return (
              <tr
                key={t.id}
                onClick={() => onSelect(t)}
                className="cursor-pointer border-b border-line/60 transition-colors last:border-0 hover:bg-panel2/60"
              >
                <td className="px-3 py-2.5 font-mono text-xs text-fog">{i + 1}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-ink">
                      {t.baseToken.symbol}
                      <span className="text-fog">/{t.quoteToken.symbol}</span>
                    </span>
                    {t.trending && (
                      <span className="rounded border border-line px-1 font-mono text-[9px] uppercase tracking-wider text-fog">
                        TRD
                      </span>
                    )}
                    {t.isNew && (
                      <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-1 font-mono text-[9px] uppercase tracking-wider text-cyan-300">
                        NEW
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-fog">{t.dex}</div>
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs text-ink">
                  {fmtPrice(t.priceUsd)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right font-mono text-xs ${
                    change > 0 ? "text-emerald-400" : change < 0 ? "text-rose-400" : "text-fog"
                  }`}
                >
                  {fmtPct(t.priceChange24h)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs text-ink">
                  {fmtUsd(t.volumeUsd24h)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs text-ink">
                  {fmtUsd(t.reserveUsd)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs text-fog">
                  {fmtUsd(t.fdvUsd)}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-xs text-fog">
                  {timeAgo(t.poolCreatedAt)}
                </td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center justify-end gap-2">
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-line">
                      <div
                        className={`h-full rounded-full ${BAR_COLOR[t.score.verdict]}`}
                        style={{ width: `${t.score.total}%` }}
                      />
                    </div>
                    <span className="tnum w-7 text-right font-mono text-xs font-bold text-ink">
                      {t.score.total}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`rounded border px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider ${VERDICT_STYLES[t.score.verdict]}`}
                  >
                    {t.score.verdict}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <a
                    href={`https://jup.ag/swap/SOL-${t.baseToken.address}`}
                    target="_blank"
                    rel="noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="inline-flex h-7 items-center gap-1 rounded border border-line px-2 font-mono text-[10px] text-fog transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
                    aria-label={`Buy ${t.baseToken.symbol} on Jupiter`}
                  >
                    SWAP <ArrowUpRight className="h-3 w-3" />
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
