import { useLayoutEffect } from "react";
import { useLocation } from "react-router-dom";

/**
 * Reset the window to the top on every route change. React Router keeps the
 * scroll position across navigations, so without this a new page can open
 * scrolled partway down (wherever the previous page was left). useLayoutEffect
 * runs before paint so there's no flash of the old scroll position.
 */
export const ScrollToTop = () => {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
};
