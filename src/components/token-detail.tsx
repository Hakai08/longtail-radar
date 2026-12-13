"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ExternalLink, ShieldAlert, X } from "lucide-react";
import { VERDICT_STYLES } from "@/lib/scoring";
import { fmtPrice, fmtUsd, timeAgo } from "@/lib/format";
import type { PoolDetail } from "@/lib/geckoterminal";

const AXIS = { fontSize: 10, fill: "#8B96A8" } as const;
const tooltipStyle = {
  backgroundColor: "#0B101A",
  border: "1px solid #1A2333",
  borderRadius: 8,
  fontSize: 12,
  color: "#E6EDF3",
};

export function TokenDetail({
  address,
  onClose,
}: {
  address: string | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<PoolDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!address) {
      setData(null);
      return;
    }
    let alive = true;
    setLoading(true);
    setError(null);
    fetch(`/api/tokens/${encodeURIComponent(address)}`)
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((j: PoolDetail) => {
        if (alive) setData(j);
      })
      .catch((e: unknown) => {
        if (alive) setError(String((e as Error)?.message ?? e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [address]);

  if (!address) return null;

  const pool = data?.pool;
  const candles = (data?.ohlcv ?? []).map((c) => ({
    time: new Date(c[0] * 1000).toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false }),
    close: c[4],
    vol: c[5],
  }));
  const radar = pool
    ? [
        { k: "LIQ", v: pool.score.liquidity },
        { k: "VOL", v: pool.score.volume },
        { k: "MOM", v: pool.score.momentum },
        { k: "AGE", v: pool.score.age },
        { k: "FDV", v: pool.score.fdvSanity },
      ]
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <aside
        className="h-full w-full max-w-md overflow-y-auto border-l border-line bg-obsidian p-5"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-label="Token detail"
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="font-mono text-lg font-bold text-ink">
              {pool ? `${pool.baseToken.symbol}/${pool.quoteToken.symbol}` : "…"}
            </div>
            <div className="mt-0.5 font-mono text-xs text-fog">
              {pool ? `${pool.dex} · ${timeAgo(pool.poolCreatedAt)} old` : "loading…"}
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded border border-line p-1.5 text-fog hover:text-ink"
            aria-label="Close detail"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && !pool && (
          <div className="mt-8 font-mono text-xs text-fog">LOADING POOL…</div>
        )}
        {error && (
          <div className="mt-8 rounded border border-rose-500/30 bg-rose-500/10 p-3 font-mono text-xs text-rose-300">
            {error}
          </div>
        )}

        {pool && (
          <>
            <div className="mt-4 grid grid-cols-2 gap-2 font-mono text-xs">
              <Stat label="PRICE" value={fmtPrice(pool.priceUsd)} />
              <Stat
                label="24H CHANGE"
                value={`${(pool.priceChange24h ?? 0) > 0 ? "+" : ""}${(pool.priceChange24h ?? 0).toFixed(1)}%`}
                tone={(pool.priceChange24h ?? 0) >= 0 ? "up" : "down"}
              />
              <Stat label="LIQUIDITY" value={fmtUsd(pool.reserveUsd)} />
              <Stat label="VOL 24H" value={fmtUsd(pool.volumeUsd24h)} />
              <Stat label="FDV" value={fmtUsd(pool.fdvUsd)} />
              <Stat
                label="TXNS 24H"
                value={`${pool.buys24h ?? 0}B / ${pool.sells24h ?? 0}S`}
                tone="plain"
              />
            </div>

            <div className="mt-4 flex items-center gap-2">
              <span
                className={`rounded border px-2 py-1 font-mono text-[10px] font-bold tracking-wider ${VERDICT_STYLES[pool.score.verdict]}`}
              >
                {pool.score.verdict} · {pool.score.total}/100
              </span>
              {pool.score.flags.map((f) => (
                <span
                  key={f}
                  className="inline-flex items-center gap-1 rounded border border-rose-500/30 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[9px] tracking-wider text-rose-300"
                >
                  <ShieldAlert className="h-3 w-3" /> {f}
                </span>
              ))}
            </div>

            {data?.coingecko && (
              <div className="mt-3 rounded-md border border-line bg-panel p-2.5 font-mono text-[10px] leading-relaxed text-fog">
                COINGECKO XREF · {data.coingecko.symbol ?? "—"}{" "}
                {fmtPrice(data.coingecko.priceUsd)}
                {data.coingecko.marketCapUsd
                  ? ` · MCAP ${fmtUsd(data.coingecko.marketCapUsd)}`
                  : ""}
                {data.coingecko.volume24hUsd
                  ? ` · VOL24H ${fmtUsd(data.coingecko.volume24hUsd)}`
                  : ""}
                {data.coingecko.priceChange24h != null
                  ? ` · 24H ${(data.coingecko.priceChange24h > 0 ? "+" : "")}${data.coingecko.priceChange24h.toFixed(1)}%`
                  : ""}
              </div>
            )}

            <div className="mt-5 font-mono text-[10px] uppercase tracking-widest text-fog">
              Price — 168H hourly (USD)
            </div>
            <div className="mt-1 h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={candles}>
                  <XAxis dataKey="time" tick={AXIS} tickLine={false} axisLine={false} minTickGap={40} />
                  <YAxis tick={AXIS} tickLine={false} axisLine={false} width={54} domain={["auto", "auto"]} tickFormatter={(v: number) => fmtPrice(v)} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [fmtPrice(v), "Close"]} />
                  <Area type="monotone" dataKey="close" stroke="#22D3EE" fill="#22D3EE" fillOpacity={0.14} strokeWidth={1.5} />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 font-mono text-[10px] uppercase tracking-widest text-fog">
              Volume — hourly
            </div>
            <div className="mt-1 h-[90px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={candles}>
                  <XAxis dataKey="time" tick={AXIS} tickLine={false} axisLine={false} minTickGap={40} />
                  <Tooltip contentStyle={tooltipStyle} formatter={(v: number) => [fmtUsd(v), "Vol"]} />
                  <Bar dataKey="vol" fill="#34D399" fillOpacity={0.5} radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-3 font-mono text-[10px] uppercase tracking-widest text-fog">
              Score breakdown
            </div>
            <div className="mt-1 h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart data={radar} outerRadius="78%">
                  <PolarGrid stroke="#1A2333" />
                  <PolarAngleAxis dataKey="k" tick={{ fontSize: 10, fill: "#8B96A8" }} />
                  <Radar dataKey="v" stroke="#34D399" fill="#34D399" fillOpacity={0.22} />
                  <Tooltip contentStyle={tooltipStyle} />
                </RadarChart>
              </ResponsiveContainer>
            </div>

            <div className="mt-5 flex gap-2">
              <a
                href={`https://jup.ag/swap?sell=So11111111111111111111111111111111111111112&buy=${pool.baseToken.address}`}
                target="_blank"
                rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 font-mono text-xs text-cyan-300 hover:bg-cyan-500/20"
              >
                BUY ON JUPITER <ExternalLink className="h-3.5 w-3.5" />
              </a>
              <a
                href={`https://geckoterminal.com/solana/pools/${pool.address}`}
                target="_blank"
                rel="noreferrer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-md border border-line px-3 py-2 font-mono text-xs text-fog hover:text-ink"
              >
                GECKOTERMINAL <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>

            <div className="mt-3 font-mono text-[10px] text-fog">
              POOL {pool.address} · MINT {pool.baseToken.address || "—"}
            </div>
          </>
        )}
      </aside>
    </div>
  );
}

function Stat({
  label,
  value,
  tone = "plain",
}: {
  label: string;
  value: string;
  tone?: "plain" | "up" | "down";
}) {
  const color =
    tone === "up" ? "text-emerald-400" : tone === "down" ? "text-rose-400" : "text-ink";
  return (
    <div className="rounded-md border border-line bg-panel p-2.5">
      <div className="text-[9px] uppercase tracking-widest text-fog">{label}</div>
      <div className={`tnum mt-0.5 text-sm font-semibold ${color}`}>{value}</div>
    </div>
  );
}
