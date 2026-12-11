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

// Default persona = the first path segment (e.g. "/admin/users" -> "admin"),
// or "none" at the root. Swap in your own mapping for meaningful personas.
const defaultPersona = (pathname: string): string => {
  const seg = pathname.split("/").filter(Boolean)[0];
  return seg ?? "none";
};

// Copy is env-first so this file rarely needs editing (only the persona routing,
// which is code, is app-specific).
export const feedbackConfig: FeedbackConfig = {
  projectSlug,
  widgetLabel: env.VITE_FEEDBACK_WIDGET_LABEL ?? "Send feedback",
  signInTitle: env.VITE_FEEDBACK_SIGNIN_TITLE ?? `${appName} feedback`,
  signInSubtitle:
    env.VITE_FEEDBACK_SIGNIN_SUBTITLE ?? "Sign in with the email your team admin invited.",
  personaResolver: defaultPersona,
};
