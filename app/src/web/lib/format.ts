/** Number and label formatting shared by every screen. Missing values show as "—". */

export const DASH = "—";

/** One decimal: 27.3 */
export function num(v: number | null | undefined, digits = 1): string {
  return v === null || v === undefined ? DASH : v.toFixed(digits);
}

/** Fraction 0.457 -> "45.7%". */
export function pct(v: number | null | undefined, digits = 1): string {
  return v === null || v === undefined ? DASH : `${(v * 100).toFixed(digits)}%`;
}

/** Signed number: +3.2 / −1.0 (uses a real minus sign). */
export function signed(v: number | null | undefined, digits = 1): string {
  if (v === null || v === undefined) return DASH;
  const s = Math.abs(v).toFixed(digits);
  return v > 0 ? `+${s}` : v < 0 ? `−${s}` : s;
}

/** "2026-12-16" or an ISO timestamp -> "Dec 16, 2026". */
export function date(iso: string | null | undefined): string {
  if (!iso) return DASH;
  const d = new Date(iso.length === 10 ? `${iso}T12:00:00` : iso);
  return Number.isNaN(d.getTime())
    ? DASH
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Short date without year: "Dec 16". */
export function shortDate(iso: string): string {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00`);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/** NBA.com zone names -> short plain labels. */
export const ZONE_LABEL: Record<string, string> = {
  "Restricted Area": "At the rim",
  "In The Paint (Non-RA)": "Paint (not at rim)",
  "Mid-Range": "Mid-range",
  "Left Corner 3": "Left corner 3",
  "Right Corner 3": "Right corner 3",
  "Above the Break 3": "Above-the-break 3",
  Backcourt: "Backcourt",
};
export const ZONE_ORDER = Object.keys(ZONE_LABEL);

export function zoneLabel(zone: string): string {
  return ZONE_LABEL[zone] ?? zone;
}

/** Tracking split buckets: "0-2 Feet - Very Tight" -> "Very tight (0–2 ft)". */
export function bucketLabel(split: string, bucket: string): string {
  const m = /^([\d+-]+)(?:\s+Feet)?(?:\s+-)?\s*(.*)$/.exec(bucket);
  if (!m) return bucket;
  const range = (m[1] ?? "").replace("-", "–");
  const name = m[2] ? m[2][0]?.toUpperCase() + m[2].slice(1).toLowerCase() : "";
  const unit = split === "defender" ? " ft" : " s";
  return name ? `${name} (${range}${unit})` : `${range}${unit}`;
}

export const GROUP_LABEL = { G: "guards", F: "forwards", C: "centers" } as const;

export type SeasonType = "Regular Season" | "Playoffs";
