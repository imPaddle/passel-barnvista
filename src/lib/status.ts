/**
 * The shared status-pill tone palette. Domain-neutral on purpose: this is the
 * single source of truth every tinted status badge maps into (via `StatusBadge`
 * / `statusToneClass`), and the feedback module's issue/severity pills use it
 * too, so no consumer needs to reach into app-specific data for it.
 *
 * Each tone corresponds to a semantic CSS-variable token (brand, info, warning,
 * success, destructive, muted, ai); see `statusToneClass` in
 * `@/components/StatusBadge`.
 */
export type StatusTone =
  | "brand"
  | "info"
  | "warning"
  | "success"
  | "destructive"
  | "muted"
  | "ai";
