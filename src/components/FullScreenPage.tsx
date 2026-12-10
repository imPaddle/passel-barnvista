import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The wrapper for a standalone (non-shell) full-screen page (WI-9): owns
 * `min-h-screen` + `bg-background` and the single source of truth for the `pt-12`
 * offset that clears the fixed h-12 DemoBanner (so no page can forget it). Centers
 * its child by default — the apply-flow card layout — pass `center={false}` for a
 * top-aligned page (e.g. Profile), and `className` for extras like page padding.
 */
export const FullScreenPage = ({
  center = true,
  className,
  children,
}: {
  center?: boolean;
  className?: string;
  children: ReactNode;
}) => (
  <div
    className={cn(
      "min-h-screen bg-background pt-12",
      center && "flex items-center justify-center",
      className
    )}
  >
    {children}
  </div>
);
