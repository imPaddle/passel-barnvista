import type { ReactNode } from "react";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

/**
 * The one editable form field (WI-4): a label stacked over its control, with
 * optional help and error text (one error token). Anchored on the
 * AnnouncementWizard `space-y-1.5` + `<Label htmlFor>` grouping. Pass the control
 * as children; `htmlFor` ties the label to it. `wide` spans two grid columns.
 *
 * Markup only — real validation via react-hook-form / `ui/form` is deferred to
 * the real product; here the `error` string is supplied by the caller.
 */
export const Field = ({
  label,
  htmlFor,
  help,
  error,
  wide,
  className,
  children,
}: {
  label?: ReactNode;
  htmlFor?: string;
  help?: ReactNode;
  error?: ReactNode;
  wide?: boolean;
  className?: string;
  children: ReactNode;
}) => (
  <div className={cn("space-y-1.5", wide && "md:col-span-2", className)}>
    {label && <Label htmlFor={htmlFor}>{label}</Label>}
    {children}
    {error ? (
      <p className="text-xs text-destructive">{error}</p>
    ) : help ? (
      <p className="text-xs text-muted-foreground">{help}</p>
    ) : null}
  </div>
);

/**
 * The one read-only display field (WI-4): a muted label above a value. Container-
 * agnostic (plain divs, so it drops into any grid, including ones with layout
 * spacers). `numeric` aligns digits with tabular-nums; `emphasis` enlarges the
 * value; `mono` for IDs; `icon` prefixes the value; `wide` spans two grid
 * columns. Falls back to an em dash when empty.
 */
export const ReadOnlyField = ({
  label,
  value,
  numeric,
  emphasis,
  mono,
  icon,
  wide,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  numeric?: boolean;
  emphasis?: boolean;
  mono?: boolean;
  icon?: ReactNode;
  wide?: boolean;
  className?: string;
}) => (
  <div className={cn(wide && "md:col-span-2", className)}>
    <div className="text-xs text-muted-foreground">{label}</div>
    <div
      className={cn(
        "mt-0.5 text-foreground",
        icon && "flex items-center gap-1.5",
        emphasis ? "text-lg font-semibold" : "text-sm",
        !emphasis && !mono && "font-medium",
        mono && "font-mono",
        numeric && "tabular-nums"
      )}
    >
      {icon && <span className="text-muted-foreground">{icon}</span>}
      {value || "—"}
    </div>
  </div>
);
