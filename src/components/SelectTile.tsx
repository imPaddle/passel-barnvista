import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * The one interactive bordered-tile button (WI-6): the shared shell behind every
 * selectable / actionable card in the app. It owns the surface (rounded-xl
 * border p-4), the tactile states (hover lift + shadow, active:scale, focus ring)
 * and the motion-reduce fallbacks; callers supply the layout via `className`
 * (flex direction, gap) and the content via children. Anchored on the ApplyV2
 * ChoiceCard/ChoiceRow treatment.
 *
 * `active` marks a chosen toggle tile (brand border + tint); omit it for
 * navigate-action tiles, which stay in the hover-lift state. Consumers:
 * ChoiceCard, ChoiceRow (apply/v2), ContextCard (retailer context gate),
 * ReportCard (reports). The `group` class is set here so children can react to
 * hover (e.g. an arrow that nudges, an icon that warms to brand).
 */
export const SelectTile = ({
  active,
  className,
  children,
  ...rest
}: {
  active?: boolean;
  children: ReactNode;
} & ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    className={cn(
      "group rounded-xl border p-4 text-left transition-all duration-200 motion-reduce:transition-none",
      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2",
      "active:scale-[0.99]",
      active
        ? "border-brand bg-brand/5 shadow-sm"
        : "border-border hover:-translate-y-0.5 hover:border-brand/40 hover:shadow-md motion-reduce:hover:translate-y-0",
      className,
    )}
    {...rest}
  >
    {children}
  </button>
);
