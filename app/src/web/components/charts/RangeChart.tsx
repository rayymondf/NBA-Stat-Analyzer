/**
 * Dot-and-range rows on one shared axis centred on 0 (a "forest plot").
 * Each row: label, a line for the 95% range, a dot for the estimate, the value as text.
 */
import { scaleLinear } from "d3-scale";
import { signed } from "../../lib/format.ts";
import { axisLimit } from "../../lib/model.ts";

export type RangeRow = {
  key: string;
  label: string;
  sub?: string;
  value: number;
  lo: number;
  hi: number;
};

export function RangeChart({ rows, unit }: { rows: RangeRow[]; unit: string }) {
  const limit = axisLimit(rows.flatMap((r) => [r.lo, r.hi]));
  const x = scaleLinear().domain([-limit, limit]).range([0, 100]).clamp(true);
  const pos = (v: number) => `${x(v)}%`;

  return (
    <div className="flex flex-col gap-1">
      {rows.map((r) => (
        <div
          key={r.key}
          className="grid grid-cols-[minmax(6rem,9rem)_1fr_3.5rem] items-center gap-3 py-1"
          title={`${r.label}: ${signed(r.value)} ${unit} (95% range ${signed(r.lo)} to ${signed(r.hi)})`}
        >
          <span className="min-w-0">
            <span className="body-medium block truncate">{r.label}</span>
            {r.sub && <span className="body-small block text-on-surface-variant">{r.sub}</span>}
          </span>
          <span className="relative h-6" aria-hidden="true">
            <span className="absolute inset-y-0 w-px bg-outline" style={{ left: pos(0) }} />
            <span
              className="absolute top-1/2 h-1 -translate-y-1/2 rounded-full bg-primary opacity-40"
              style={{ left: pos(r.lo), width: `${x(r.hi) - x(r.lo)}%` }}
            />
            <span
              className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-surface"
              style={{ left: pos(r.value) }}
            />
          </span>
          <span className="label-large tabular text-right">
            {signed(r.value)}
            <span className="sr-only">
              {" "}
              {unit}, 95% range {signed(r.lo)} to {signed(r.hi)}
            </span>
          </span>
        </div>
      ))}
      <div
        className="label-small grid grid-cols-[minmax(6rem,9rem)_1fr_3.5rem] gap-3 text-on-surface-variant"
        aria-hidden="true"
      >
        <span />
        <span className="flex justify-between">
          <span>−{limit}</span>
          <span>0</span>
          <span>+{limit}</span>
        </span>
        <span />
      </div>
    </div>
  );
}
