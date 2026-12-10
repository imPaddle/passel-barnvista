import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A single toggleable filter pill (WI-8): a rounded-full chip that fills with the
 * brand color when active. Used in filter rows to switch a facet on and off
 * (transaction types, auto-renewal state, etc.). Distinct from `ViewTab`, which is
 * the larger segmented view switch above a queue.
 *
 * Pass an optional `count` to show a trailing badge (e.g. how many items match
 * the facet); `title` sets a hover tooltip for a label that may be long.
 */
export const FilterPill = ({
  active,
  onClick,
  count,
  title,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count?: number;
  title?: string;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    title={title}
    className={cn(
      "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none",
      active
        ? "border-brand bg-brand text-brand-foreground"
        : "border-border text-muted-foreground hover:text-foreground"
    )}
  >
    <span className="truncate">{children}</span>
    {count !== undefined && (
      <span
        className={cn(
          "flex-shrink-0 rounded-full px-1.5 text-[10px] tabular-nums",
          active
            ? "bg-brand-foreground/20 text-brand-foreground"
            : "bg-foreground/[0.06] text-muted-foreground"
        )}
      >
        {count}
      </span>
    )}
  </button>
);
