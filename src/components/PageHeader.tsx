import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one page header (WI-5), anchored on the LoanDetailView header block: an
 * optional leading element (avatar/icon), a title in the canonical token
 * `text-2xl font-medium tracking-tight`, an optional subtitle, and a right-side
 * `actions` slot. Responsive: stacks the actions below the title on narrow
 * widths and reflows to a row at `md` (buyer phone-first), so a page does not
 * re-derive this each time. Reserve `font-semibold` for wizard step titles; do
 * not pass it here.
 */
export const PageHeader = ({
  title,
  subtitle,
  eyebrow,
  actions,
  leading,
  className,
  titleClassName,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  leading?: ReactNode;
  className?: string;
  titleClassName?: string;
}) => (
  <div className={cn("mb-6 flex flex-col gap-4 md:flex-row md:items-center md:justify-between", className)}>
    <div className="flex min-w-0 items-center gap-4">
      {leading}
      <div className="min-w-0">
        {eyebrow && (
          <div className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {eyebrow}
          </div>
        )}
        <h1 className={cn("text-2xl font-medium tracking-tight text-foreground text-balance", titleClassName)}>
          {title}
        </h1>
        {subtitle && (
          <p className="mt-1 max-w-2xl text-balance text-sm text-muted-foreground">{subtitle}</p>
        )}
      </div>
    </div>
    {actions && <div className="flex flex-shrink-0 flex-wrap gap-2">{actions}</div>}
  </div>
);
