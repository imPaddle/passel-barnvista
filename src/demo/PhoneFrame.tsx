import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Smartphone } from "lucide-react";

/**
 * The Phone view (D6): the same URL rendered in an iframe 390 px wide, so the
 * screen's real small-screen layout applies (breakpoints follow the frame's
 * width; it is not a scaled picture). The frame loads the app with `embed=1`,
 * which hides the demo bar inside it.
 *
 * The window and the frame keep each other's address in step with messages:
 *  - the frame reports where it is after every navigation (`bv-loc`), and the
 *    window's address bar follows, so a copied link reopens the same screen;
 *  - when the window changes route or flips Today / Modernized, it tells the
 *    frame to go there (`bv-nav`) instead of reloading it.
 * Data and persona stay in step through the shared store (localStorage).
 */

const FRAME_WIDTH = 390;
const FRAME_HEIGHT = 844;

/** The part of an address both sides agree on: path plus params, minus device/embed. */
const routeKey = (pathname: string, search: string): string => {
  const params = new URLSearchParams(search);
  params.delete("device");
  params.delete("embed");
  params.sort();
  return `${pathname}?${params.toString()}`;
};

const frameUrl = (pathname: string, search: string): string => {
  const params = new URLSearchParams(search);
  params.delete("device");
  params.set("embed", "1");
  return `${pathname}?${params.toString()}`;
};

export const PhoneFrame = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const frame = useRef<HTMLIFrameElement>(null);
  // The src is set once; later changes travel as messages so the frame never reloads.
  const [src] = useState(() => frameUrl(location.pathname, location.search));
  const frameKey = useRef<string | null>(null);
  const windowKey = routeKey(location.pathname, location.search);
  const windowKeyRef = useRef(windowKey);
  const windowUrlRef = useRef(frameUrl(location.pathname, location.search));
  windowKeyRef.current = windowKey;
  windowUrlRef.current = frameUrl(location.pathname, location.search);
  const pendingWindowNav = useRef(false);

  // Window moved (route change, Today / Modernized flip): send the frame there.
  useEffect(() => {
    if (frameKey.current === null) {
      // Frame not ready yet: remember that the window moved since `src` was set.
      if (windowUrlRef.current !== src) pendingWindowNav.current = true;
      return;
    }
    if (frameKey.current !== windowKey) {
      frame.current?.contentWindow?.postMessage({ type: "bv-nav", to: windowUrlRef.current }, window.location.origin);
    }
  }, [windowKey, src]);

  // Frame moved (a click inside it): the window's address follows.
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      const data = event.data as { type?: string; pathname?: string; search?: string };
      if (data?.type !== "bv-loc" || typeof data.pathname !== "string" || typeof data.search !== "string") return;
      const first = frameKey.current === null;
      frameKey.current = routeKey(data.pathname, data.search);
      if (first && pendingWindowNav.current) {
        pendingWindowNav.current = false;
        if (frameKey.current !== windowKeyRef.current) {
          frame.current?.contentWindow?.postMessage({ type: "bv-nav", to: windowUrlRef.current }, window.location.origin);
        }
        return;
      }
      if (frameKey.current !== windowKeyRef.current) {
        const params = new URLSearchParams(data.search);
        params.delete("embed");
        params.set("device", "phone");
        navigate({ pathname: data.pathname, search: `?${params.toString()}` }, { replace: true });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  return (
    <div className="flex min-h-[100dvh] flex-col items-center bg-muted px-4 pb-6 pt-16">
      <p className="mb-3 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Smartphone className="h-3.5 w-3.5" aria-hidden />
        Phone view · {FRAME_WIDTH} px wide · the same screen and the same data
      </p>
      <div
        className="overflow-hidden rounded-[2.75rem] border-[10px] border-sidebar bg-background shadow-2xl ring-1 ring-border"
        style={{ width: FRAME_WIDTH + 20, height: `min(${FRAME_HEIGHT + 20}px, calc(100dvh - 7.5rem))` }}
      >
        <iframe
          ref={frame}
          src={src}
          title="Phone view of the current screen"
          className="block h-full w-full border-0 bg-background"
        />
      </div>
    </div>
  );
};

/**
 * Runs inside the frame: reports each navigation to the window around it and
 * follows the window's navigation requests. Renders nothing.
 */
export const EmbedBridge = ({ ready }: { ready: boolean }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const here = `${location.pathname}${location.search}`;
  const hereRef = useRef(here);
  hereRef.current = here;

  useEffect(() => {
    if (!ready || window.parent === window) return;
    window.parent.postMessage({ type: "bv-loc", pathname: location.pathname, search: location.search }, window.location.origin);
  }, [ready, location.pathname, location.search]);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin || event.source !== window.parent) return;
      const data = event.data as { type?: string; to?: string };
      if (data?.type === "bv-nav" && typeof data.to === "string" && data.to.startsWith("/") && data.to !== hereRef.current) {
        navigate(data.to, { replace: true });
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [navigate]);

  return null;
};
