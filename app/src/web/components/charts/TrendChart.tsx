/** One stat per game as a line, with the average as a dashed line. Drawn with d3-scale/shape. */
import { extent, max, mean } from "d3-array";
import { scaleLinear } from "d3-scale";
import { line } from "d3-shape";
import { num, shortDate } from "../../lib/format.ts";
import { useWidth } from "./useWidth.ts";

export type TrendPoint = { date: string; value: number; label: string };

const HEIGHT = 200;
const M = { top: 12, right: 12, bottom: 24, left: 36 };

export function TrendChart({ points, statLabel }: { points: TrendPoint[]; statLabel: string }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  if (points.length === 0) return null;

  const avg = mean(points, (p) => p.value) ?? 0;
  const x = scaleLinear()
    .domain(extent(points, (_, i) => i) as [number, number])
    .range([M.left, width - M.right]);
  if (points.length === 1) x.domain([-1, 1]);
  const y = scaleLinear()
    .domain([0, max(points, (p) => p.value) || 1])
    .nice(4)
    .range([HEIGHT - M.bottom, M.top]);
  const path = line<TrendPoint>()
    .x((_, i) => x(i))
    .y((p) => y(p.value))(points);
  const first = points[0];
  const last = points[points.length - 1];

  return (
    <div ref={ref} className="w-full">
      <svg
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`${statLabel} in each of ${points.length} games; average ${num(avg)}`}
        className="block"
      >
        <g className="label-small" fill="var(--md-on-surface-variant)">
          {y.ticks(4).map((t) => (
            <g key={t}>
              <line
                x1={M.left}
                x2={width - M.right}
                y1={y(t)}
                y2={y(t)}
                stroke="var(--md-outline-variant)"
                strokeWidth={1}
              />
              <text x={M.left - 8} y={y(t)} dy="0.32em" textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          {first && (
            <text x={M.left} y={HEIGHT - 6}>
              {shortDate(first.date)}
            </text>
          )}
          {last && points.length > 1 && (
            <text x={width - M.right} y={HEIGHT - 6} textAnchor="end">
              {shortDate(last.date)}
            </text>
          )}
        </g>
        <line
          x1={M.left}
          x2={width - M.right}
          y1={y(avg)}
          y2={y(avg)}
          stroke="var(--md-tertiary)"
          strokeWidth={2}
          strokeDasharray="6 6"
        />
        <path d={path ?? ""} fill="none" stroke="var(--md-primary)" strokeWidth={2} />
        <g fill="var(--md-primary)">
          {points.map((p, i) => (
            <circle key={`${p.date}-${i}`} cx={x(i)} cy={y(p.value)} r={3.5}>
              <title>{`${shortDate(p.date)} ${p.label}: ${p.value} ${statLabel}`}</title>
            </circle>
          ))}
        </g>
      </svg>
      <p className="body-small mt-1 flex gap-4 text-on-surface-variant">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 bg-primary" /> {statLabel} each game
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-4 border-t-2 border-dashed border-tertiary" /> Average {num(avg)}
        </span>
      </p>
    </div>
  );
}
