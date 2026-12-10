import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * The one dashboard KPI tile (WI-6): an uppercase label (optionally icon-led)
 * over a large tabular figure, with optional helper text. Anchored on the
 * RetailerDashboard shape, always tabular-nums, with the buyer dashboard's
 * staggered fade-in entrance built in: pass an increasing `delay` across a row
 * of tiles to cascade them in. The compact loan-detail figure is a separate
 * primitive, `LoanStat` in components/loans/primitives.
 */
export const StatCard = ({
  label,
  value,
  helper,
  icon,
  delay = 0,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  helper?: ReactNode;
  icon?: ReactNode;
  delay?: number;
  className?: string;
}) => (
  <Card
    className={cn(
      "p-5 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none",
      className,
    )}
    style={{ animationDelay: `${delay}ms` }}
  >
    <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
      {icon}
      {label}
    </div>
    <div className="mt-1 text-2xl font-medium tracking-tight text-foreground tabular-nums">
      {value}
    </div>
    {helper && <div className="mt-1 text-xs text-muted-foreground">{helper}</div>}
  </Card>
);
