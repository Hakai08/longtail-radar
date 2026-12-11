export type ScoreVerdict = "PRIME" | "SOLID" | "WATCH" | "DUST";

export type PoolScore = {
  total: number;
  verdict: ScoreVerdict;
  flags: string[];
  liquidity: number;
  volume: number;
  momentum: number;
  age: number;
  fdvSanity: number;
};

export type ScoreInput = {
  liquidityUsd?: number | null;
  reserveUsd?: number | null;
  volumeUsd24h?: number | null;
  fdvUsd?: number | null;
  buys24h?: number | null;
  sells24h?: number | null;
  priceChange24h?: number | null;
  poolCreatedAt?: string | null;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/** log-scale 0..100 against a saturation cap. */
function logScale(v: number | null | undefined, cap: number): number {
  const x = v ?? 0;
  if (x <= 0 || !Number.isFinite(x)) return 0;
  return Math.round(clamp01(Math.log10(x + 1) / Math.log10(cap + 1)) * 100);
}

/**
 * Deterministic long-tail scoring engine — Liquidity/MCap ratio, 24h volume
 * velocity, pool age, and buy/sell pressure. Pure function, no network, so the
 * AI agent ALWAYS works live in demos even without paid keys.
 */
export function scorePool(input: ScoreInput): PoolScore {
  const liquidity = logScale(input.reserveUsd ?? input.liquidityUsd, 250_000);
  const volume = logScale(input.volumeUsd24h, 1_000_000);

  const buys = input.buys24h ?? 0;
  const sells = input.sells24h ?? 0;
  const txns = buys + sells;
  const buyRatio = txns > 0 ? buys / txns : 0.5;
  const pct = Math.min(50, Math.max(-50, input.priceChange24h ?? 0));
  const momentum = Math.round(
    clamp01(buyRatio) * 60 + clamp01((pct + 10) / 20) * 40,
  );

  const created = input.poolCreatedAt ? new Date(input.poolCreatedAt).getTime() : NaN;
  const ageH = Number.isFinite(created) ? (Date.now() - created) / 3_600_000 : NaN;
  let age = 55; // unknown
  if (Number.isFinite(ageH)) {
    if (ageH < 2) age = 40; // too fresh — verify before touching
    else if (ageH < 72) age = 100; // prime discovery window
    else if (ageH < 24 * 14) age = 80;
    else if (ageH < 24 * 60) age = 65;
    else age = 50;
  }
  const ageScore = Number.isFinite(age) ? age : 55;

  const fdv = input.fdvUsd ?? 0;
  const liq = input.reserveUsd ?? input.liquidityUsd ?? 0;
  const fdvRatio = fdv > 0 && liq > 0 ? fdv / liq : NaN;
  const fdvSanity = Number.isFinite(fdvRatio)
    ? Math.round(clamp01(Math.log10(500 / Math.min(fdvRatio, 500)) / Math.log10(500 / 15)) * 100)
    : 50;

  const total = Math.round(
    liquidity * 0.3 + volume * 0.25 + momentum * 0.2 + ageScore * 0.15 + fdvSanity * 0.1,
  );

  const flags: string[] = [];
  if (liq > 0 && liq < 10_000) flags.push("THIN LIQUIDITY");
  if (txns > 20 && buyRatio < 0.35) flags.push("SELL PRESSURE");
  if (Number.isFinite(fdvRatio) && fdvRatio > 100) flags.push("FDV STRETCHED");
  if (Number.isFinite(ageH) && ageH < 2) flags.push("FRESH POOL");

  const verdict: ScoreVerdict =
    total >= 75 ? "PRIME" : total >= 60 ? "SOLID" : total >= 40 ? "WATCH" : "DUST";

  return { total, verdict, flags, liquidity, volume, momentum, age: ageScore, fdvSanity };
}

export const VERDICT_STYLES: Record<ScoreVerdict, string> = {
  PRIME: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  SOLID: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40",
  WATCH: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  DUST: "bg-rose-500/15 text-rose-300 border-rose-500/40",
};
