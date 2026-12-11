"use client";

import { Radar, RefreshCw } from "lucide-react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export function Header({ onRefresh, loading }: { onRefresh: () => void; loading: boolean }) {
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-obsidian/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center gap-3 px-4">
        <Radar className="h-5 w-5 text-cyan" />
        <div className="leading-tight">
          <div className="font-mono text-sm font-bold tracking-[0.18em] text-ink">
            LONGTAIL RADAR
          </div>
          <div className="hidden text-[10px] uppercase tracking-widest text-fog sm:block">
            Solana long-tail token intelligence
          </div>
        </div>
        <span className="ml-2 hidden items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] tracking-widest text-emerald-300 md:flex">
          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
          LIVE · SOLANA
        </span>
        <div className="ml-auto flex items-center gap-2">
          <button
            onClick={onRefresh}
            disabled={loading}
            className="flex h-9 items-center gap-1.5 rounded-md border border-line bg-panel px-3 font-mono text-xs text-fog transition-colors hover:text-ink disabled:opacity-50"
            aria-label="Refresh data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span className="hidden sm:inline">REFRESH</span>
          </button>
          <WalletMultiButton className="!h-9 !rounded-md !border !border-cyan-500/40 !bg-cyan-500/10 !px-3 !font-mono !text-xs !text-cyan-300 hover:!bg-cyan-500/20" />
        </div>
      </div>
    </header>
  );
}
