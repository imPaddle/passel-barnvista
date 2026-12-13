import { useViewState } from "./viewState";

/**
 * The scope setting (Demo menu > "Show options outside the base quote"; kept in
 * the URL as `options=on|off`, off by default). True when the items marked
 * Later in the project doc `plan/delivery-backlog.md` are shown.
 */
export const useOptions = (): boolean => useViewState().options;
