/**
 * Half-court shot chart drawn as plain SVG.
 * NBA shot coordinates are tenths of a foot with the hoop at (0, 0): x runs
 * sideline to sideline (-250..250) and y runs up the court (baseline at -52,
 * half-court line at 417.5). The hoop is drawn at the top, as on NBA.com.
 */

const X_MIN = -250;
const X_MAX = 250;
const Y_MIN = -52;
const Y_MAX = 417.5;

export type ShotPoint = { locX: number; locY: number; made: number };

function CourtLines() {
  return (
    <g stroke="var(--md-outline-variant)" strokeWidth={2.5} fill="none">
      <rect x={X_MIN} y={Y_MIN} width={X_MAX - X_MIN} height={Y_MAX - Y_MIN} />
      {/* hoop and backboard */}
      <circle cx={0} cy={0} r={7.5} />
      <line x1={-30} y1={-7.5} x2={30} y2={-7.5} strokeWidth={3.5} />
      {/* restricted area (4 ft) */}
      <path d="M -40 0 A 40 40 0 0 0 40 0" />
      {/* paint (16 ft wide) and free-throw circle */}
      <rect x={-80} y={Y_MIN} width={160} height={190 - Y_MIN} />
      <path d="M -60 190 A 60 60 0 0 0 60 190" />
      <path d="M -60 190 A 60 60 0 0 1 60 190" strokeDasharray="10 10" />
      {/* three-point line: straight corners (22 ft) then the 23.75 ft arc */}
      <line x1={-220} y1={Y_MIN} x2={-220} y2={89.5} />
      <line x1={220} y1={Y_MIN} x2={220} y2={89.5} />
      <path d="M -220 89.5 A 237.5 237.5 0 0 0 220 89.5" />
      {/* centre circle at half court */}
      <path d={`M -60 ${Y_MAX} A 60 60 0 0 1 60 ${Y_MAX}`} />
    </g>
  );
}

/** Made shots are filled dots; missed shots are hollow rings. Backcourt heaves are left out. */
export function ShotChart({ shots, label }: { shots: ShotPoint[]; label: string }) {
  const onCourt = shots.filter((s) => s.locY <= Y_MAX);
  const made = onCourt.filter((s) => s.made === 1);
  const missed = onCourt.filter((s) => s.made !== 1);
  return (
    <figure className="m-0">
      <svg
        viewBox={`${X_MIN - 4} ${Y_MIN - 4} ${X_MAX - X_MIN + 8} ${Y_MAX - Y_MIN + 8}`}
        role="img"
        aria-label={`${label}: ${made.length} made and ${missed.length} missed shots`}
        className="block h-auto w-full rounded-md bg-surface-container-low"
      >
        <CourtLines />
        <g fill="none" stroke="var(--md-on-surface-variant)" strokeWidth={1.5} opacity={0.45}>
          {missed.map((s, i) => (
            <circle key={i} cx={s.locX} cy={s.locY} r={4} />
          ))}
        </g>
        <g fill="var(--md-primary)" opacity={0.8}>
          {made.map((s, i) => (
            <circle key={i} cx={s.locX} cy={s.locY} r={4.5} />
          ))}
        </g>
      </svg>
      <figcaption className="body-small mt-2 flex gap-4 text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full bg-primary" /> Made ({made.length})
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full border-[1.5px] border-on-surface-variant" /> Missed
          ({missed.length})
        </span>
      </figcaption>
    </figure>
  );
}
