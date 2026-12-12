import type { ReactNode } from "react";
import { Check, CircleDashed, CornerUpLeft } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TrackerItem {
  key: string;
  label: ReactNode;
  /** done = behind us; current = where it stands now; blocked = stopped here (sent back); todo = still ahead. */
  state: "done" | "current" | "blocked" | "todo";
  /** Who and when, or what it is waiting on. */
  detail?: ReactNode;
}

const DOT: Record<TrackerItem["state"], string> = {
  done: "border-success bg-success text-white",
  current: "border-brand bg-brand/10 text-brand",
  blocked: "border-warning bg-warning/15 text-warning",
  todo: "border-border bg-card text-muted-foreground",
};

/**
 * A record's path through a few fixed steps, each with who and when: a work
 * order's Requested -> Approved -> Pending / Open -> Completed. A row of steps
 * at laptop width, a vertical list at phone width. Read-only; the actions that
 * move the record sit beside it.
 */
export const StepTracker = ({ steps, ariaLabel, className }: { steps: TrackerItem[]; ariaLabel: string; className?: string }) => (
  <ol aria-label={ariaLabel} className={cn("flex flex-col gap-0 sm:flex-row sm:gap-0", className)}>
    {steps.map((step, i) => (
      <li
        key={step.key}
        data-state={step.state}
        data-testid={`tracker-${step.key}`}
        aria-current={step.state === "current" || step.state === "blocked" ? "step" : undefined}
        className="relative flex min-w-0 flex-1 gap-3 pb-4 last:pb-0 sm:flex-col sm:gap-2 sm:pb-0 sm:pr-3"
      >
        {/* The line to the next step */}
        {i < steps.length - 1 && (
          <span
            aria-hidden
            className={cn(
              "absolute left-[13px] top-7 h-[calc(100%-1.75rem)] w-0.5 sm:left-7 sm:top-[13px] sm:h-0.5 sm:w-[calc(100%-1.75rem)]",
              step.state === "done" ? "bg-success" : "bg-border",
            )}
          />
        )}
        <span className={cn("relative z-[1] flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2", DOT[step.state])}>
          {step.state === "done" ? <Check className="h-4 w-4" aria-hidden />
            : step.state === "blocked" ? <CornerUpLeft className="h-3.5 w-3.5" aria-hidden />
            : step.state === "current" ? <CircleDashed className="h-4 w-4 animate-[spin_6s_linear_infinite] motion-reduce:animate-none" aria-hidden />
            : <span className="text-xs font-medium tabular-nums">{i + 1}</span>}
        </span>
        <span className="min-w-0">
          <span className={cn("block text-sm font-medium", step.state === "todo" ? "text-muted-foreground" : "text-foreground")}>{step.label}</span>
          {step.detail && <span className="mt-0.5 block text-xs text-muted-foreground">{step.detail}</span>}
        </span>
      </li>
    ))}
  </ol>
);
