import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one clickable-row treatment for the app (FP-234). Two contexts share it:
 * list rows use `<RowLink>`; table rows (DataTable's `onRowClick`) reuse
 * `clickableRowInteraction` so a list row and a table row read identically.
 * Reach for this instead of hand-rolling a hover-highlight + focus-ring +
 * chevron row.
 */

/** Hover + focus + motion tokens shared by every clickable row (list or table). */
export const clickableRowInteraction =
  "transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none";

/** Full class for a list-context clickable row: a padded, rounded `<Link>`. */
export const clickableRowClass = cn(
  "group -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3",
  clickableRowInteraction
);

/**
 * Trailing chevron that nudges toward the brand color on hover. Relies on the
 * row carrying the `group` class (both `RowLink` and DataTable's interactive
 * rows do).
 */
export const RowChevron = () => (
  <ChevronRight
    aria-hidden="true"
    className="h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-brand motion-reduce:transition-none"
  />
);

interface RowLinkProps {
  to: string;
  /** Right-aligned content shown just before the chevron (amount, status pill…). */
  trailing?: ReactNode;
  className?: string;
  /** Left / primary content. */
  children: ReactNode;
}

/**
 * A clickable list row: the whole row is one `<Link>`, with a standard hover
 * highlight, focus ring, and trailing chevron. Compose primary content as
 * `children` and any right-aligned figure/pill as `trailing`.
 */
export const RowLink = ({ to, trailing, className, children }: RowLinkProps) => (
  <Link to={to} className={cn(clickableRowClass, className)}>
    <div className="min-w-0">{children}</div>
    <div className="flex flex-shrink-0 items-center gap-2">
      {trailing}
      <RowChevron />
    </div>
  </Link>
);
