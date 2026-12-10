// Product modules: the area of the product a page belongs to. Issues inherit
// their module from the route they were filed against, which lets the feedback
// portal group and filter by product area. This map is the single source of
// truth - add a route prefix here as you build pages so their issues categorize
// automatically. It ships empty; every route simply maps to "no module" until
// you populate it.
//
// Example:
//   { key: "onboarding", name: "Onboarding", week: "1", order: 1,
//     routePrefixes: ["/onboarding", "/welcome"] }

export interface FeedbackModule {
  key: string;
  name: string;
  week: string; // roadmap week(s); display only
  order: number;
  // Route prefixes that belong to this module. A route matches when it equals
  // the prefix or starts with `${prefix}/`. Longest match wins.
  routePrefixes: string[];
}

export const MODULES: FeedbackModule[] = [];

export const MODULE_BY_KEY: Record<string, FeedbackModule> = Object.fromEntries(
  MODULES.map((m) => [m.key, m])
);

// The module a route belongs to, or null if it maps to none. Longest prefix wins.
export const moduleForRoute = (route: string | null | undefined): FeedbackModule | null => {
  if (!route) return null;
  let best: FeedbackModule | null = null;
  let bestLen = -1;
  for (const m of MODULES) {
    for (const prefix of m.routePrefixes) {
      const matches = route === prefix || route.startsWith(`${prefix}/`);
      if (matches && prefix.length > bestLen) {
        best = m;
        bestLen = prefix.length;
      }
    }
  }
  return best;
};
