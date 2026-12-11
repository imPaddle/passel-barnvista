import { useSyncExternalStore } from "react";
import type { DemoState, Lang, PersonaKey } from "./types";
import { buildSeed, DEFAULT_TODAY_SITE_ID, DEMO_STATE_VERSION, PERSONA_IDS } from "./seed";

/**
 * The demo store (D4): one object saved to localStorage, shared by both views
 * and by every tab and frame of the same browser.
 *
 *  - `useDomain()` reads the records; `updateDomain(fn)` changes them.
 *  - `resetDemoData()` regenerates the seed relative to now.
 *  - A saved state from an older `DEMO_STATE_VERSION` is reseeded on load.
 *  - Another tab (or the Phone frame) saving a change is picked up through the
 *    browser's `storage` event, so two windows stay in step.
 *
 * The session (who is signed in, language, Today's "Current Site") is kept
 * under its own key so Reset demo data does not sign the presenter out.
 */

const STATE_KEY = "bv-demo-state";
const SESSION_KEY = "bv-demo-session";

const read = <T,>(key: string): T | null => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
};

const write = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the demo still works for this page load.
  }
};

// ---- Domain state -------------------------------------------------------------

const loadState = (): DemoState => {
  const saved = read<DemoState>(STATE_KEY);
  if (saved && saved.version === DEMO_STATE_VERSION) return saved;
  const fresh = buildSeed(new Date());
  write(STATE_KEY, fresh);
  return fresh;
};

let state: DemoState = loadState();
const stateListeners = new Set<() => void>();
const emitState = () => stateListeners.forEach((fn) => fn());

export const getDomain = (): DemoState => state;

/** Change the records. Pass a function that returns the next state (do not mutate). */
export const updateDomain = (fn: (current: DemoState) => DemoState): void => {
  state = fn(state);
  write(STATE_KEY, state);
  emitState();
};

/** Reset demo data: a fresh seed, dated from now. */
export const resetDemoData = (): void => {
  state = buildSeed(new Date());
  write(STATE_KEY, state);
  emitState();
};

const subscribeState = (fn: () => void) => {
  stateListeners.add(fn);
  return () => stateListeners.delete(fn);
};

/** The demo records. Re-renders when they change, in this tab or another. */
export const useDomain = (): DemoState => useSyncExternalStore(subscribeState, getDomain);

// ---- Session --------------------------------------------------------------------

export interface DemoSession {
  signedIn: boolean;
  persona: PersonaKey;
  /** Language for the Modernized view. Follows the persona's preference until changed by hand. */
  lang: Lang;
  /** Today's "Current Site" dropdown. */
  todaySiteId: string;
}

const DEFAULT_SESSION: DemoSession = { signedIn: false, persona: "admin", lang: "en", todaySiteId: DEFAULT_TODAY_SITE_ID };

let session: DemoSession = { ...DEFAULT_SESSION, ...(read<Partial<DemoSession>>(SESSION_KEY) ?? {}) };
const sessionListeners = new Set<() => void>();

export const getSession = (): DemoSession => session;

const setSession = (patch: Partial<DemoSession>) => {
  session = { ...session, ...patch };
  write(SESSION_KEY, session);
  sessionListeners.forEach((fn) => fn());
};

const subscribeSession = (fn: () => void) => {
  sessionListeners.add(fn);
  return () => sessionListeners.delete(fn);
};

export const useSession = (): DemoSession => useSyncExternalStore(subscribeSession, getSession);

const languageOf = (persona: PersonaKey): Lang =>
  state.people.find((p) => p.id === PERSONA_IDS[persona])?.language ?? "en";

/** Sign in as a persona (also the Demo menu's switch). Language follows the person's preference. */
export const signInAs = (persona: PersonaKey): void => setSession({ signedIn: true, persona, lang: languageOf(persona) });
export const signOut = (): void => setSession({ signedIn: false });
export const setLanguage = (lang: Lang): void => setSession({ lang });
export const setTodaySite = (todaySiteId: string): void => setSession({ todaySiteId });

// ---- Cross-tab sync ---------------------------------------------------------------

if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key === STATE_KEY) {
      const next = read<DemoState>(STATE_KEY);
      state = next && next.version === DEMO_STATE_VERSION ? next : loadState();
      emitState();
    } else if (event.key === SESSION_KEY) {
      session = { ...DEFAULT_SESSION, ...(read<Partial<DemoSession>>(SESSION_KEY) ?? {}) };
      sessionListeners.forEach((fn) => fn());
    }
  });
}
