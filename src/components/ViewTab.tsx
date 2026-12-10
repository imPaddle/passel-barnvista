import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * A segmented view toggle (WI-8): one button in the small row above a queue that
 * switches between working sets, e.g. "Action needed" / "All". Pressed state is
 * brand-filled; pass a trailing count chip as part of `children` if needed.
 */
export const ViewTab = ({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={cn(
      "inline-flex items-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none",
      active ? "bg-brand text-brand-foreground" : "text-muted-foreground hover:text-foreground"
    )}
  >
    {children}
  </button>
);
