import { useCallback } from "react";
import type { To } from "react-router-dom";
import { useViewState, viewSearch } from "./viewState";

/**
 * Builds in-app link targets that keep the two demo switches in the URL.
 * `const to = useScreenTo(); <Link to={to("/training")} />`. A query string on
 * the path is kept alongside the switches: `to("/?tab=team")`.
 */
export const useScreenTo = () => {
  const { view, device, options } = useViewState();
  return useCallback(
    (path: string): To => {
      const [pathname, query] = path.split("?");
      const params = new URLSearchParams(viewSearch(view, device));
      if (query) new URLSearchParams(query).forEach((value, key) => params.set(key, value));
      return { pathname, search: `?${params.toString()}` };
    },
    // `options` is read by viewSearch itself; listed so links refresh when it flips.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [view, device, options],
  );
};
