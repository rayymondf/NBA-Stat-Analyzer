/** Plain-language reading of a league-adjusted gap and its 95% range (see pipeline/MODEL_CARD.md). */
export type Verdict = "above" | "below" | "unclear";

export function verdict([lo, hi]: [number, number]): Verdict {
  if (lo > 0) return "above";
  if (hi < 0) return "below";
  return "unclear";
}

/** "2026-05-17..2026-12-16" -> "2026-05-17" (null if the format is unexpected). */
export function rangeStart(range: string): string | null {
  const m = /^(\d{4}-\d{2}-\d{2})\.\./.exec(range);
  return m?.[1] ?? null;
}

/** Symmetric axis limit for ranges, rounded up to a multiple of 5 (at least 5). */
export function axisLimit(values: number[]): number {
  const m = Math.max(5, ...values.map((v) => Math.abs(v)));
  return Math.ceil(m / 5) * 5;
}
