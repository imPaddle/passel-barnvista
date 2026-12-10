import { feedbackConfig } from "../feedback.config";

export interface CaptureContext {
  route: string;
  persona: string;
  viewport: { width: number; height: number; devicePixelRatio: number };
  user_agent: string;
  app_version: string;
}

const APP_VERSION =
  (import.meta.env.VITE_APP_BUILD as string | undefined) ?? import.meta.env.MODE;

export const captureContext = (): CaptureContext => ({
  route: `${window.location.pathname}${window.location.search}`,
  persona: feedbackConfig.personaResolver(window.location.pathname),
  viewport: {
    width: window.innerWidth,
    height: window.innerHeight,
    devicePixelRatio: window.devicePixelRatio,
  },
  user_agent: navigator.userAgent,
  app_version: APP_VERSION,
});
