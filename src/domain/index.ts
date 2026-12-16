/**
 * The shared domain layer (plan/build-spec.md, section 3). Pages import from
 * here: types, the store hooks, and the pure selectors.
 */
import { useDomain, useSession } from "./store";
import { PERSONA_IDS } from "./seed";
import type { Person } from "./types";

export * from "./types";
export * from "./options";
export * from "./groups";
export * from "./selectors";
export * from "./training";
export * from "./trainingBuilder";
export * from "./dashboards";
export * from "./workOrders";
export * from "./schedule";
export * from "./people";
export * from "./inPerson";
export * from "./sops";
export * from "./audits";
export * from "./rewards";
export { DEMO_AUDIT_TARGET_ID } from "./auditSeed";
export { buildSeed, DEMO_STATE_VERSION, PERSONA_IDS, WEAK_SITE_ID, NO_BACKUP_SITE_ID, DEFAULT_TODAY_SITE_ID } from "./seed";
export {
  useDomain,
  useSession,
  getDomain,
  getSession,
  updateDomain,
  resetDemoData,
  signInAs,
  signOut,
  setLanguage,
  setTodaySite,
  type DemoSession,
} from "./store";

/** The person behind the current persona. */
export const useCurrentPerson = (): Person => {
  const state = useDomain();
  const { persona } = useSession();
  return state.people.find((p) => p.id === PERSONA_IDS[persona]) ?? state.people[0];
};
