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

// The prototype's areas, in build order (plan/build-spec.md, section 4). The
// "week" label carries the build chat that owns the area.
export const MODULES: FeedbackModule[] = [
  { key: "home", name: "Home and sign-in", week: "A", order: 1, routePrefixes: ["/", "/sign-in"] },
  { key: "training", name: "Training", week: "B", order: 2, routePrefixes: ["/training"] },
  { key: "create-training", name: "Create a training", week: "C", order: 3, routePrefixes: ["/training/new"] },
  { key: "people-schedule", name: "People & schedule", week: "D", order: 4, routePrefixes: ["/people", "/schedule", "/in-person"] },
  { key: "work-orders-alerts", name: "Work orders & alerts", week: "E", order: 5, routePrefixes: ["/work-orders", "/alerts"] },
  { key: "sops", name: "SOPs", week: "F", order: 6, routePrefixes: ["/sops"] },
  { key: "dashboards", name: "Dashboards", week: "G", order: 7, routePrefixes: ["/dashboards"] },
  { key: "audits", name: "Audits", week: "J", order: 8, routePrefixes: ["/audits"] },
  { key: "rewards", name: "Rewards", week: "J", order: 9, routePrefixes: ["/rewards"] },
];

export const MODULE_BY_KEY: Record<string, FeedbackModule> = Object.fromEntries(
  MODULES.map((m) => [m.key, m])
);

// The module a route belongs to, or null if it maps to none. Longest prefix wins.
export const moduleForRoute = (rawRoute: string | null | undefined): FeedbackModule | null => {
  if (!rawRoute) return null;
  // Issues store the route with its query string (the two demo switches);
  // match on the path alone. "/training/<id>/edit" is the builder, not the player.
  const route = rawRoute.split("?")[0].split("#")[0];
  if (/^\/training\/[^/]+\/edit$/.test(route)) return MODULE_BY_KEY["create-training"] ?? null;
  let best: FeedbackModule | null = null;
  let bestLen = -1;
  for (const m of MODULES) {
    for (const prefix of m.routePrefixes) {
      // "/" is Home only; it must not swallow every other route.
      const matches = prefix === "/" ? route === "/" : route === prefix || route.startsWith(`${prefix}/`);
      if (matches && prefix.length > bestLen) {
        best = m;
        bestLen = prefix.length;
      }
    }
  }
  return best;
};
