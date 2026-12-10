import * as React from "react";
import { ChevronDown } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

/**
 * A Card whose body collapses behind a clickable header (title + optional
 * description + a chevron that rotates open). The header is a real `<button>`
 * with a focus ring, and the expand/collapse animation honors `motion-reduce`.
 *
 * Controlled via `open`/`onOpenChange` so a page can drive a whole set from one
 * place (e.g. an "Expand all / Collapse all" toggle); pass `defaultOpen` instead
 * for simple uncontrolled use. `contentClassName` styles the body wrapper (e.g.
 * `space-y-6` for a card with several field groups).
 */
export const CollapsibleCard = ({
  title,
  description,
  open,
  onOpenChange,
  defaultOpen,
  className,
  contentClassName,
  children,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultOpen?: boolean;
  className?: string;
  contentClassName?: string;
  children: React.ReactNode;
}) => (
  <Card className={cn("overflow-hidden", className)}>
    <Collapsible open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 p-6 text-left transition-colors hover:bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 motion-reduce:transition-none">
        <div className="min-w-0">
          <h2 className="text-lg font-medium tracking-tight text-foreground">{title}</h2>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        <ChevronDown
          className="h-5 w-5 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none"
          aria-hidden="true"
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="overflow-hidden data-[state=closed]:animate-collapsible-up data-[state=open]:animate-collapsible-down motion-reduce:animate-none">
        <div className={cn("px-6 pb-6 pt-0", contentClassName)}>{children}</div>
      </CollapsibleContent>
    </Collapsible>
  </Card>
);
