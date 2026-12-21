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

/** Local calendar date "YYYY-MM-DD" for a Date (not UTC). */
export function localIsoDate(d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Shift a "YYYY-MM-DD" date by whole days. */
export function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return localIsoDate(d);
}

/** Day heading for game lists: "Today", "Tomorrow", "Yesterday", else "Thu, Dec 18". */
export function dayLabel(iso: string, today: string): string {
  if (iso === today) return "Today";
  if (iso === addDays(today, 1)) return "Tomorrow";
  if (iso === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${iso}T12:00:00`);
  const sameYear = iso.slice(0, 4) === today.slice(0, 4);
  return d.toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    ...(sameYear ? {} : { year: "numeric" }),
  });
}

/**
 * Tip-off in the viewer's time zone with the zone shown, e.g. "7:00 PM EST";
 * null if not announced. `timeZone` is only passed by tests.
 */
export function tipoffTime(utc: string | null, timeZone?: string): string | null {
  if (!utc) return null;
  const d = new Date(utc);
  return Number.isNaN(d.getTime())
    ? null
    : d.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short",
        ...(timeZone ? { timeZone } : {}),
      });
}

/**
 * The calendar day a game falls on in the viewer's time zone (from its tip-off),
 * so a late game is listed under the right day; NBA.com's US Eastern date if no time.
 */
export function localGameDate(
  game: { date: string; tipoffUtc: string | null },
  timeZone?: string,
): string {
  if (!game.tipoffUtc) return game.date;
  const d = new Date(game.tipoffUtc);
  if (Number.isNaN(d.getTime())) return game.date;
  // en-CA formats dates as YYYY-MM-DD.
  return d.toLocaleDateString("en-CA", timeZone ? { timeZone } : {});
}

/** The viewer's time zone, e.g. "Eastern Standard Time (EST)". */
export function viewerTimeZone(now = new Date()): string {
  const short = now.toLocaleTimeString("en-US", { timeZoneName: "short" }).split(" ").at(-1);
  const long = now
    .toLocaleTimeString("en-US", { timeZoneName: "long" })
    .split(" ")
    .slice(2)
    .join(" ");
  return long && short && long !== short ? `${long} (${short})` : (short ?? "your time zone");
}

/** "12-13" team record, or null when unknown. */
export function record(wins: number | null, losses: number | null): string | null {
  return wins === null || losses === null ? null : `${wins}-${losses}`;
}

/** 1 -> "1st", 2 -> "2nd", 13 -> "13th", 22 -> "22nd". */
export function ordinal(n: number): string {
  const tens = n % 100;
  const suffix = tens >= 11 && tens <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th");
  return `${n}${n % 10 > 3 ? "th" : suffix}`;
}

/**
 * True when a game is still listed as upcoming but its tip-off has passed: it has been
 * played (or is being played) and the result comes with the next data refresh.
 */
export function awaitingResult(
  game: { status: string; tipoffUtc: string | null },
  now = Date.now(),
): boolean {
  if (game.status !== "upcoming" || !game.tipoffUtc) return false;
  const t = Date.parse(game.tipoffUtc);
  return !Number.isNaN(t) && t < now;
}

/** Whole days between an ISO timestamp and now; null if unknown. */
export function daysSince(iso: string | null | undefined, now = Date.now()): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : Math.floor((now - t) / 86_400_000);
}
