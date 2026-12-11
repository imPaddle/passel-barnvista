import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: ReactNode;
  /** Optional leading icon. */
  icon?: ReactNode;
  /** Accessible name when the label is hidden or is not plain text. */
  ariaLabel?: string;
}

/**
 * A compact two-or-three way switch: a row of buttons where exactly one is
 * pressed. Used by the demo bar (Today / Modernized, Laptop / Phone, EN / ES);
 * reuse it for any small either-or control. Controlled via `value` + `onChange`.
 * `disabled` greys the whole control out (pair it with a tooltip saying why).
 */
export const SegmentedSwitch = <T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  disabled = false,
  size = "sm",
  className,
}: {
  value: T;
  onChange: (value: T) => void;
  options: SegmentedOption<T>[];
  ariaLabel: string;
  disabled?: boolean;
  size?: "sm" | "md";
  className?: string;
}) => (
  <div
    role="group"
    aria-label={ariaLabel}
    className={cn(
      "inline-flex shrink-0 items-center rounded-lg border border-border bg-muted p-0.5",
      disabled && "opacity-50",
      className,
    )}
  >
    {options.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={active}
          aria-label={option.ariaLabel}
          onClick={() => !active && onChange(option.value)}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md font-medium transition-colors motion-reduce:transition-none",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
            "disabled:cursor-not-allowed",
            size === "sm" ? "px-2.5 py-1 text-xs" : "px-3.5 py-1.5 text-sm",
            active
              ? "bg-card text-foreground shadow-sm"
              : "text-muted-foreground enabled:hover:text-foreground",
          )}
        >
          {option.icon}
          {option.label}
        </button>
      );
    })}
  </div>
);
