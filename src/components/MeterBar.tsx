import { cn } from "@/lib/utils";

export type MeterTone = "brand" | "gold" | "success" | "warning" | "destructive";

const FILL: Record<MeterTone, string> = {
  brand: "bg-brand",
  gold: "bg-gold",
  success: "bg-success",
  warning: "bg-warning",
  destructive: "bg-destructive",
};

/**
 * A thin horizontal meter for one percentage (progress, compliance). Pass
 * `value` 0 to 100 and a `tone`; `label` is the accessible name. The fill
 * animates on change (off under reduced motion). For a chart of several
 * series, use the charts in Dashboards instead.
 */
export const MeterBar = ({
  value,
  tone = "brand",
  label,
  className,
}: {
  value: number;
  tone?: MeterTone;
  label: string;
  className?: string;
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      className={cn("h-2 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-500 ease-out motion-reduce:transition-none", FILL[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
};

/** The usual reading of a compliance percentage: green at 90 and up, amber from 75, red below. */
export const complianceTone = (percent: number): MeterTone =>
  percent >= 90 ? "success" : percent >= 75 ? "warning" : "destructive";
