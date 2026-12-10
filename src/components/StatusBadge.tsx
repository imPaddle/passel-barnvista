import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/lib/status";

/**
 * Single source of truth for status pills (WI-1). Every tinted status badge in
 * the app — origination, servicing, loan, application, renewal, and the feedback
 * widget — renders through `StatusBadge` / `statusToneClass`, so a token change
 * reaches all of them at once and light/dark both hold up.
 *
 * Language: the "tint-outline" species — a subtle `/10` fill, a `/40` border,
 * and tone-colored text (the `muted` tone uses the neutral border + `/50` fill).
 * The older solid-fill variant is retired.
 *
 * Not routed through here on purpose: the icon+text / status-dot indicators
 * (e.g. the admin announcement pill, membership + store dots) are a distinct,
 * already-tokenized idiom with no fill; folding them in would add chrome the
 * design did not ask for.
 */
export const statusToneClass: Record<StatusTone, string> = {
  brand: "border-brand/40 bg-brand/10 text-brand",
  info: "border-info/40 bg-info/10 text-info",
  warning: "border-warning/40 bg-warning/10 text-warning",
  success: "border-success/40 bg-success/10 text-success",
  destructive: "border-destructive/40 bg-destructive/10 text-destructive",
  muted: "border-border bg-muted/50 text-muted-foreground",
  ai: "border-ai/40 bg-ai/10 text-ai",
};

export const StatusBadge = ({
  tone,
  label,
  className,
}: {
  tone: StatusTone;
  label: ReactNode;
  className?: string;
}) => (
  <Badge variant="outline" className={cn("font-medium", statusToneClass[tone], className)}>
    {label}
  </Badge>
);
