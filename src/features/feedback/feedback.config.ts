import { getSession } from "@/domain/store";
import { readViewState } from "@/demo/viewState";

export interface FeedbackConfig {
  /** Slug of the row in feedback.projects this app talks to. */
  projectSlug: string;
  /** Label shown next to the floating widget when expanded. */
  widgetLabel: string;
  /** Sign-in page heading. */
  signInTitle: string;
  /** Sign-in page subheading. */
  signInSubtitle: string;
  /**
   * Returns the "persona" string stored on every issue's context. Lets host apps
   * tag where a feedback item was filed from (a customer view, an internal page,
   * a marketing landing, whatever the host considers meaningful). The default
   * below uses the first path segment, which is a reasonable start; replace it
   * with your own route-to-persona mapping.
   */
  personaResolver: (pathname: string) => string;
}

const env = import.meta.env;
const projectSlug = env.VITE_FEEDBACK_PROJECT_SLUG ?? "passel-barnvista";
const appName = (env.VITE_APP_NAME as string | undefined) ?? "BarnVista";

// The persona stored on every issue: who the reviewer was viewing as, and which
// side and width of the screen they were on, e.g. "manager · modern · phone".
// Read from the demo session and the two switches, so an issue can be
// reproduced exactly.
const demoPersona = (): string => {
  const session = getSession();
  const { view, device } = readViewState();
  return [session.signedIn ? session.persona : "signed-out", view, device].join(" · ");
};

// Copy is env-first so this file rarely needs editing (only the persona routing,
// which is code, is app-specific).
export const feedbackConfig: FeedbackConfig = {
  projectSlug,
  widgetLabel: env.VITE_FEEDBACK_WIDGET_LABEL ?? "Send feedback",
  signInTitle: env.VITE_FEEDBACK_SIGNIN_TITLE ?? `${appName} feedback`,
  signInSubtitle:
    env.VITE_FEEDBACK_SIGNIN_SUBTITLE ?? "Sign in with the email your team admin invited.",
  personaResolver: demoPersona,
};
