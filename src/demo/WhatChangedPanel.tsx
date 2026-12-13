import { Quote, Sparkles } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { translate } from "@/i18n";
import type { ScreenMeta } from "./screens";

/**
 * "What changed" (D13): the request items a Modernized screen answers, in
 * Passel's own words from the project request, with the Today screens it
 * replaces. Opened from the demo bar.
 */
export const WhatChangedPanel = ({
  screen,
  open,
  onOpenChange,
  options = false,
}: {
  /** The scope setting: also list the items answered only with it on. */
  options?: boolean;
  screen: ScreenMeta | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => (
  <Sheet open={open} onOpenChange={onOpenChange}>
    <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
      <SheetHeader className="text-left">
        <SheetTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-gold" aria-hidden />
          What changed
        </SheetTitle>
        <SheetDescription>
          {screen
            ? `${translate("en", screen.titleKey as Parameters<typeof translate>[1])}: the items from your project request that this screen answers.`
            : "Open a screen to see the request items it answers."}
        </SheetDescription>
      </SheetHeader>

      {screen && (
        <div className="mt-6 space-y-6">
          <ul className="space-y-3">
            {screen.scope.map((item) => (
              <li key={item} className="flex gap-3 rounded-lg border border-border bg-card p-3">
                <Quote className="mt-0.5 h-4 w-4 shrink-0 text-brand-lilac" aria-hidden />
                <span className="text-sm text-foreground">{item}</span>
              </li>
            ))}
            {options && screen.optionScope?.map((item) => (
              <li key={item} className="flex gap-3 rounded-lg border border-border bg-card p-3">
                <Quote className="mt-0.5 h-4 w-4 shrink-0 text-brand-lilac" aria-hidden />
                <span className="text-sm text-foreground">
                  {item} <span className="ml-1 rounded-full border border-border px-1.5 text-[11px] font-medium text-muted-foreground">Option</span>
                </span>
              </li>
            ))}
          </ul>

          <div>
            <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {screen.todayTitles.length > 1
                ? `Replaces ${screen.todayTitles.length} screens in today's BarnVista`
                : "Replaces in today's BarnVista"}
            </h3>
            <ol className="mt-2 space-y-1 text-sm text-foreground">
              {screen.todayTitles.map((title, i) => (
                <li key={title} className="flex gap-2">
                  {screen.todayTitles.length > 1 && (
                    <span className="tabular-nums text-muted-foreground">{i + 1}.</span>
                  )}
                  {title}
                </li>
              ))}
            </ol>
          </div>

          <p className="text-xs text-muted-foreground">
            Flip the switch in the demo bar to Today to see the current screen with the same data.
          </p>
        </div>
      )}
    </SheetContent>
  </Sheet>
);
