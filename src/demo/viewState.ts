import { useCallback, useMemo } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * The two demo switches (D5, D6), kept in the URL on every route:
 *   ?view=today|modern      which side of the screen renders (default modern)
 *   &device=laptop|phone    full width, or the same URL in a 390 px frame (default laptop)
 *   &embed=1                set on the URL inside the phone frame; hides the demo bar
 *   &options=off|on         the Demo menu's "Show options outside the base quote" (default off)
 *
 * The last choice is remembered in localStorage; the URL wins when both exist,
 * so a shared link opens on the side it was copied from.
 */
export type View = "today" | "modern";
export type Device = "laptop" | "phone";

const VIEW_KEY = "bv-view";
const DEVICE_KEY = "bv-device";
const OPTIONS_KEY = "bv-options";

/**
 * True for the document inside the phone frame. Decided once, from the URL the
 * frame was loaded with: navigation inside the frame is client-side, so the
 * flag holds for the frame's whole life.
 */
export const IS_EMBED: boolean =
  typeof window !== "undefined" && new URLSearchParams(window.location.search).get("embed") === "1";

if (IS_EMBED) document.documentElement.dataset.embed = "1";

const remembered = (key: string): string | null => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

const remember = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Not fatal: the URL still carries the choice.
  }
};

const asView = (v: string | null): View | null => (v === "today" || v === "modern" ? v : null);
const asDevice = (v: string | null): Device | null => (v === "laptop" || v === "phone" ? v : null);

const asOptions = (v: string | null): boolean | null => (v === "on" ? true : v === "off" ? false : null);

/**
 * The scope setting, read without React: true when the items outside the base
 * quote (marked Later in plan/delivery-backlog.md) are shown. The URL wins over
 * the remembered choice; the default is off.
 */
export const readOptions = (search: string = window.location.search): boolean =>
  asOptions(new URLSearchParams(search).get("options")) ?? asOptions(remembered(OPTIONS_KEY)) ?? false;

/** Read the switches without React (used by the feedback persona resolver). */
export const readViewState = (search: string = window.location.search): { view: View; device: Device } => {
  const params = new URLSearchParams(search);
  return {
    view: asView(params.get("view")) ?? asView(remembered(VIEW_KEY)) ?? "modern",
    device: IS_EMBED ? "phone" : asDevice(params.get("device")) ?? asDevice(remembered(DEVICE_KEY)) ?? "laptop",
  };
};

/** The search string every in-app URL should carry for the current switches. */
export const viewSearch = (view: View, device: Device): string => {
  const params = new URLSearchParams();
  params.set("view", view);
  if (IS_EMBED) params.set("embed", "1");
  else params.set("device", device);
  params.set("options", readOptions() ? "on" : "off");
  return `?${params.toString()}`;
};

export const useViewState = () => {
  const [params, setParams] = useSearchParams();

  const view: View = asView(params.get("view")) ?? asView(remembered(VIEW_KEY)) ?? "modern";
  const device: Device = IS_EMBED
    ? "laptop"
    : asDevice(params.get("device")) ?? asDevice(remembered(DEVICE_KEY)) ?? "laptop";

  const options: boolean = asOptions(params.get("options")) ?? asOptions(remembered(OPTIONS_KEY)) ?? false;

  const setOptions = useCallback(
    (next: boolean) => {
      remember(OPTIONS_KEY, next ? "on" : "off");
      setParams((prev) => {
        const p = new URLSearchParams(prev);
        p.set("options", next ? "on" : "off");
        return p;
      }, { replace: true });
    },
    [setParams],
  );

  const setView = useCallback(
    (next: View) => {
      remember(VIEW_KEY, next);
      setParams((prev) => {
        const p = new URLSearchParams(prev);
        p.set("view", next);
        return p;
      }, { replace: true });
    },
    [setParams],
  );

  const setDevice = useCallback(
    (next: Device) => {
      if (IS_EMBED) return;
      remember(DEVICE_KEY, next);
      setParams((prev) => {
        const p = new URLSearchParams(prev);
        p.set("device", next);
        return p;
      }, { replace: true });
    },
    [setParams],
  );

  /** True when the URL does not yet carry both switches (ViewLayout then writes them in). */
  const needsCanonical =
    asView(params.get("view")) === null ||
    asOptions(params.get("options")) === null ||
    (IS_EMBED ? params.get("embed") !== "1" : asDevice(params.get("device")) === null);

  return useMemo(
    () => ({ view, device, options, embed: IS_EMBED, setView, setDevice, setOptions, needsCanonical }),
    [view, device, options, setView, setDevice, setOptions, needsCanonical],
  );
};
