import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type FigureTone = "neutral" | "success" | "destructive";

const VALUE_TONE: Record<FigureTone, string> = {
  neutral: "text-foreground",
  success: "text-success",
  destructive: "text-destructive",
};

/**
 * A headline figure that is also a control: a large tabular number under an
 * uppercase label, pressed to show the records behind it (the dashboard's
 * Assigned / Complete / Not complete). Controlled via `pressed` + `onPress`.
 * For a figure that is not a control, use `StatCard`.
 */
export const FigureTile = ({
  label,
  value,
  helper,
  icon,
  tone = "neutral",
  pressed,
  onPress,
  delay = 0,
  className,
  ...rest
}: {
  label: ReactNode;
  value: ReactNode;
  helper?: ReactNode;
  icon?: ReactNode;
  tone?: FigureTone;
  /** Leave both out for a figure that only shows its number (drawn as a plain tile). */
  pressed?: boolean;
  onPress?: () => void;
  delay?: number;
  className?: string;
  "data-testid"?: string;
}) => {
  const Tag = onPress ? "button" : "div";
  return (
  <Tag
    {...(onPress ? { type: "button" as const, "aria-pressed": Boolean(pressed), onClick: onPress } : {})}
    style={{ animationDelay: `${delay}ms` }}
    className={cn(
      "flex min-w-0 flex-col rounded-lg border bg-card p-3 text-left shadow-sm transition-[border-color,box-shadow,transform] sm:p-5",
      "animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none motion-reduce:transition-none",
      onPress && "hover:-translate-y-0.5 hover:shadow-md active:scale-[0.99] motion-reduce:hover:translate-y-0",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
      pressed ? "border-brand ring-1 ring-brand" : "border-border",
      className,
    )}
    {...rest}
  >
    <span className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground sm:text-xs">
      {icon}
      <span className="min-w-0">{label}</span>
    </span>
    <span className={cn("mt-1 text-3xl font-medium tracking-tight tabular-nums sm:text-4xl", VALUE_TONE[tone])}>{value}</span>
    {helper && <span className="mt-1 text-xs text-muted-foreground">{helper}</span>}
  </Tag>
  );
};
