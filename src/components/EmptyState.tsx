import type { ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * The one empty-state card (WI-8): a centered (optional) icon, optional title, a
 * muted message, and an optional action, for when a list or section has nothing
 * to show. The icon is tinted for you — pass the bare lucide element. For an empty
 * *table*, use DataTable's `empty` prop instead; this is the card-shaped empty for
 * non-table sections.
 */
export const EmptyState = ({
  icon,
  title,
  message,
  action,
  className,
}: {
  icon?: ReactNode;
  title?: ReactNode;
  message: ReactNode;
  action?: ReactNode;
  className?: string;
}) => (
  <Card className={cn("flex flex-col items-center gap-2 p-10 text-center", className)}>
    {icon && <span className="text-muted-foreground/60">{icon}</span>}
    {title && <h2 className="text-base font-medium text-foreground">{title}</h2>}
    <p className="max-w-md text-sm text-muted-foreground">{message}</p>
    {action && <div className="mt-1">{action}</div>}
  </Card>
);
