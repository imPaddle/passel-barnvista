import { useLocation } from "react-router-dom";

/**
 * Where an entity link was clicked from (FP-242). An `EntityLink` can carry a
 * `NavSource` in the router's location state so the destination page can offer a
 * "back" affordance to the exact page you came from, instead of its default
 * parent. `href` is the route to return to; `label` is the back-link text
 * ("Back to loan ML-R112").
 */
export interface NavSource {
  href: string;
  label: string;
}

/**
 * Reads the `NavSource` the arriving link stashed in location state, or null on a
 * direct visit (typed URL, refresh, or a plain link that carried no source). A
 * destination page uses this to override its default back link:
 * `useNavSource() ?? { href: defaultHref, label: defaultLabel }`.
 */
export const useNavSource = (): NavSource | null => {
  const location = useLocation();
  const state = location.state as { source?: NavSource } | null;
  return state?.source ?? null;
};
