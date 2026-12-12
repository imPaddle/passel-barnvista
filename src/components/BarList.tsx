import type { ReactNode } from "react";
import { MeterBar, type MeterTone } from "@/components/MeterBar";

export interface BarListRow {
  key: string;
  label: ReactNode;
  /** Muted text after the label ("12 people"). */
  detail?: ReactNode;
  /** Bar length, 0 to 100. */
  value: number;
  /** The figure shown at the end of the row ("80%", "7"). Always visible, so the bar is never the only carrier. */
  valueLabel: ReactNode;
  tone?: MeterTone;
  /** Accessible name for the bar, and the hover text for the row. */
  ariaLabel: string;
}

/**
 * A ranked list of thin horizontal bars: one measure across several groups
 * (completion by department, average score by site). Each row carries its
 * label and its figure in text; the bar only shows the comparison. Pass rows
 * already sorted. For a single percentage use `MeterBar`.
 */
export const BarList = ({ rows, className }: { rows: BarListRow[]; className?: string }) => (
  <ul className={className ?? "space-y-3"}>
    {rows.map((row) => (
      <li key={row.key} title={row.ariaLabel}>
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <span className="min-w-0 truncate">
            <span className="font-medium text-foreground">{row.label}</span>
            {row.detail && <span className="text-muted-foreground"> · {row.detail}</span>}
          </span>
          <span className="shrink-0 font-medium tabular-nums text-foreground">{row.valueLabel}</span>
        </div>
        <MeterBar value={row.value} tone={row.tone ?? "brand"} label={row.ariaLabel} className="mt-1.5" />
      </li>
    ))}
  </ul>
);
