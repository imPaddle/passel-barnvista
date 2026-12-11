/**
 * Internal-only navigation (the component Catalog, the launcher's Welcome tab).
 * Shown on the local dev server; hidden on deployed builds unless
 * `VITE_SHOW_INTERNAL_NAV=true` is set at build time. The routes still resolve
 * by URL, so this hides links, it does not protect anything.
 */
export const showInternalNav: boolean =
  import.meta.env.DEV || import.meta.env.VITE_SHOW_INTERNAL_NAV === "true";
