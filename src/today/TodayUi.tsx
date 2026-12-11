import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Building blocks for the Today side: the current BarnVista look, rebuilt from
 * scratch in this stack (no markup or stylesheets are copied from the source).
 * Everything here lives inside `[data-view="today"]`, which carries its own
 * tokens (see index.css), so the usual token classes render in today's colors.
 * Do not improve these: the point is a faithful "before".
 */

/** A panel with the purple header bar (title, optional icon). */
export const TodayCard = ({
  title,
  icon,
  children,
  className,
}: {
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className={cn("rounded border border-border bg-card shadow-sm", className)}>
    <header className="flex items-center gap-2 rounded-t bg-primary px-3 py-2 text-primary-foreground">
      {icon}
      <p className="text-base font-semibold">{title}</p>
    </header>
    <div className="p-4">{children}</div>
  </section>
);

/** Table classes for the wide, bordered tables of the current app. */
export const todayTable = "w-full min-w-[860px] border-collapse text-sm";
export const todayTh = "border-b-2 border-border px-3 py-2 text-left font-semibold text-foreground whitespace-nowrap";
export const todayTd = "border-b border-border px-3 py-2 align-top";

/** A text link in today's orange. */
export const todayLink = "text-link hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-link";

/** The small bordered button of the current app. */
export const todayButton =
  "inline-flex items-center rounded border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary";
export const todayButtonPrimary =
  "inline-flex items-center rounded border border-primary bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

/**
 * The fidelity note every Today screen carries until Passel's screenshots
 * arrive (D7). Rendered by the Today shell under each screen.
 */
export const TodayFootnote = () => (
  <p className="mt-3 text-center text-xs text-muted-foreground">
    Rebuilt from the current application's screens; layout pending a check against live screenshots.
  </p>
);
