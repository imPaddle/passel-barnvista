import type { ReactNode } from "react";
import { DialogHeader } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

/**
 * The header for a panel-style dialog (WI-7): a bordered, padded band that
 * divides the header from a scrolling or full-bleed body. Use it whenever the
 * DialogContent is `p-0` (so the header supplies its own padding and the divider
 * rule). Pass the DialogTitle / DialogDescription (and, for a header with
 * right-aligned actions, a trailing node) as children; add
 * `className="flex-row items-center justify-between space-y-0"` for the
 * title-left / actions-right layout.
 */
export const PanelDialogHeader = ({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) => (
  <DialogHeader className={cn("border-b border-border px-6 py-4", className)}>{children}</DialogHeader>
);
