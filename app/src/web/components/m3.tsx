/**
 * Small Material Design 3 component set (https://m3.material.io/components).
 * Only what this app needs; styling comes from the M3 tokens in styles.css.
 */
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./Icon.tsx";

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(" ");

// ---- Buttons --------------------------------------------------------------

type ButtonVariant = "filled" | "tonal" | "outlined" | "text";
const BUTTON: Record<ButtonVariant, string> = {
  filled: "bg-primary text-on-primary",
  tonal: "bg-secondary-container text-on-secondary-container",
  outlined: "border border-outline text-primary",
  text: "text-primary",
};

export function Button({
  variant = "filled",
  icon,
  children,
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; icon?: IconName }) {
  return (
    <button
      type="button"
      {...rest}
      className={cx(
        "state-layer label-large inline-flex h-10 items-center justify-center gap-2 rounded-full px-6",
        "disabled:opacity-38 disabled:pointer-events-none",
        icon && "pl-4",
        BUTTON[variant],
        className,
      )}
    >
      {icon && <Icon name={icon} size={18} />}
      {children}
    </button>
  );
}

export function IconButton({
  icon,
  label,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      {...rest}
      className="state-layer inline-flex size-10 items-center justify-center rounded-full text-on-surface-variant"
    >
      <Icon name={icon} />
    </button>
  );
}

// ---- Cards ------------------------------------------------------------------

type CardVariant = "filled" | "elevated" | "outlined";
const CARD: Record<CardVariant, string> = {
  filled: "bg-surface-container-highest",
  elevated: "bg-surface-container-low elevation-1",
  outlined: "bg-surface border border-outline-variant",
};

export function Card({
  variant = "outlined",
  title,
  subtitle,
  action,
  children,
  className,
}: {
  variant?: CardVariant;
  title?: string;
  subtitle?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx("rounded-md p-4", CARD[variant], className)}>
      {(title || action) && (
        <header className="mb-3 flex items-start justify-between gap-2">
          <div>
            {title && <h2 className="title-medium text-on-surface">{title}</h2>}
            {subtitle && <p className="body-small text-on-surface-variant">{subtitle}</p>}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

// ---- Chips and segmented buttons -------------------------------------------

export function FilterChip({
  selected,
  onClick,
  children,
}: {
  selected: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      className={cx(
        "state-layer label-large inline-flex h-8 items-center gap-2 rounded-sm px-4",
        selected
          ? "bg-secondary-container pl-2 text-on-secondary-container"
          : "border border-outline-variant text-on-surface-variant",
      )}
    >
      {selected && <Icon name="check" size={18} />}
      {children}
    </button>
  );
}

export function SegmentedButton<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-full border border-outline"
    >
      {options.map((o, i) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(o.value)}
            className={cx(
              "state-layer label-large inline-flex h-10 items-center gap-2 px-4",
              i > 0 && "border-l border-outline",
              i === 0 && "rounded-l-full",
              i === options.length - 1 && "rounded-r-full",
              selected ? "bg-secondary-container text-on-secondary-container" : "text-on-surface",
            )}
          >
            {selected && <Icon name="check" size={18} />}
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// ---- Tabs (primary) --------------------------------------------------------

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
}: {
  tabs: { value: T; label: string }[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="tablist" className="flex overflow-x-auto border-b border-outline-variant">
      {tabs.map((t) => {
        const selected = t.value === value;
        return (
          <button
            key={t.value}
            type="button"
            role="tab"
            aria-selected={selected}
            onClick={() => onChange(t.value)}
            className={cx(
              "state-layer title-small relative h-12 min-w-24 flex-1 px-4 sm:flex-none",
              selected ? "text-primary" : "text-on-surface-variant",
            )}
          >
            {t.label}
            {selected && (
              <span className="absolute inset-x-4 bottom-0 h-[3px] rounded-t-full bg-primary" />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ---- Stat tile, progress, list item, empty state ---------------------------

export function StatTile({
  label,
  value,
  detail,
  tone = "neutral",
}: {
  label: string;
  value: string;
  detail?: string;
  tone?: "neutral" | "good" | "bad";
}) {
  return (
    <div className="rounded-md bg-surface-container-low p-4">
      <p className="label-medium text-on-surface-variant">{label}</p>
      <p
        className={cx(
          "headline-small tabular mt-1",
          tone === "good" && "text-primary",
          tone === "bad" && "text-error",
        )}
      >
        {value}
      </p>
      {detail && <p className="body-small mt-1 text-on-surface-variant">{detail}</p>}
    </div>
  );
}

/** Horizontal bar 0-100 (e.g. a percentile). */
export function PercentileBar({ label, value }: { label: string; value: number | null }) {
  return (
    <div className="grid grid-cols-[minmax(7rem,1fr)_3fr_2.5rem] items-center gap-3">
      <span className="body-medium text-on-surface-variant">{label}</span>
      <div className="h-2 rounded-full bg-surface-container-highest">
        {value !== null && (
          <div
            className="h-2 rounded-full bg-primary"
            style={{ width: `${Math.max(2, value)}%` }}
          />
        )}
      </div>
      <span className="label-large tabular text-right">{value ?? "—"}</span>
    </div>
  );
}

export function LinearProgress() {
  return (
    <div
      role="progressbar"
      aria-label="Loading"
      className="h-1 overflow-hidden rounded-full bg-secondary-container"
    >
      <div className="h-1 w-1/3 animate-[progress_1.2s_ease-in-out_infinite] rounded-full bg-primary" />
    </div>
  );
}

export function ListItem({
  headline,
  supporting,
  leading,
  trailing,
  onClick,
}: {
  headline: string;
  supporting?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="state-layer flex min-h-14 w-full items-center gap-4 px-4 py-2 text-left"
    >
      {leading}
      <span className="min-w-0 flex-1">
        <span className="body-large block truncate text-on-surface">{headline}</span>
        {supporting && (
          <span className="body-medium block truncate text-on-surface-variant">{supporting}</span>
        )}
      </span>
      {trailing}
    </button>
  );
}

export function EmptyState({ icon, title, body }: { icon: IconName; title: string; body: string }) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-12 text-center">
      <Icon name={icon} size={40} className="text-on-surface-variant" />
      <p className="title-medium">{title}</p>
      <p className="body-medium max-w-sm text-on-surface-variant">{body}</p>
    </div>
  );
}
