import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one section "eyebrow" (WI-5): a small uppercase, wide-tracked, muted label
 * that sits above a group of fields or a sub-section. Single source for the
 * eyebrow token; consolidates the three near-identical local SectionHeader defs.
 * Default `mb-3`; pass `className="mb-0"` (tailwind-merge wins) for the no-margin case.
 */
export const SectionHeader = ({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) => (
  <div className={cn("text-xs font-medium uppercase tracking-wider text-muted-foreground mb-3", className)}>
    {children}
  </div>
);
