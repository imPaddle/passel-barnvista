import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { NavSource } from "@/lib/navSource";

/**
 * The one inline cross-reference treatment (FP-242). Where an object's subtext
 * names *another* navigable object (a loan header names its borrower, a sub-loan
 * names its parent loan), wrap that name in `EntityLink` so every cross-reference
 * reads identically: it inherits the surrounding text color at rest — calm, not a
 * sea of blue underlines — and warms to the brand with an underline on hover and
 * on keyboard focus. Reuses the shared `ring-brand/40` focus ring.
 *
 * `to` is intentionally nullable: pass an undefined/empty href when the target
 * isn't navigable (an optional id, or an object with no page) and the children
 * render as plain text, so a caller can linkify a reference conditionally without
 * branching at the call site.
 *
 * Pass `source` to describe the page the link sits on: the destination reads it
 * (via `useNavSource`) to point its "back" affordance at where you came from,
 * instead of its default parent (FP-242).
 */
export const EntityLink = ({
  to,
  source,
  children,
  className,
}: {
  to?: string | null;
  source?: NavSource;
  children: ReactNode;
  className?: string;
}) => {
  if (!to) return <>{children}</>;
  return (
    <Link
      to={to}
      state={source ? { source } : undefined}
      className={cn(
        "rounded-sm underline-offset-4 transition-colors hover:text-brand hover:underline focus-visible:text-brand focus-visible:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none",
        className,
      )}
    >
      {children}
    </Link>
  );
};
