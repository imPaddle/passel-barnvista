import type { Assignment, AssignmentStatus, DemoState, Person, Site, Sop, Training, WorkOrder } from "./types";
import { COMPLETED_STATUS } from "./options";
import { matchesAnyRule } from "./groups";

/**
 * Pure functions over the demo state. Pages call these through `useDomain()`;
 * nothing here touches React, storage or the clock except through the `now`
 * argument, so the same data reads the same on both views.
 */

const DAY = 86_400_000;

export const fullName = (p: Pick<Person, "firstName" | "lastName">) => `${p.firstName} ${p.lastName}`;

export const personById = (state: DemoState, id: string | null | undefined): Person | undefined =>
  id ? state.people.find((p) => p.id === id) : undefined;

export const siteById = (state: DemoState, id: string | null | undefined): Site | undefined =>
  id ? state.sites.find((s) => s.id === id) : undefined;

export const trainingById = (state: DemoState, id: string): Training | undefined =>
  state.trainings.find((t) => t.id === id);

/** Whole days from `now` to `date` (negative when in the past). */
export const daysUntil = (date: string, now: number = Date.now()): number =>
  Math.ceil((new Date(date).getTime() - now) / DAY - 1e-9);

// ---- People and reporting lines -------------------------------------------

/** Direct reports only. */
export const directReports = (state: DemoState, managerId: string): Person[] =>
  state.people.filter((p) => p.managerId === managerId && p.status === "active");

/** Direct and indirect reports (the whole reporting line below a manager). */
export const allReports = (state: DemoState, managerId: string): Person[] => {
  const out: Person[] = [];
  const seen = new Set<string>([managerId]);
  let frontier = [managerId];
  while (frontier.length) {
    const next: string[] = [];
    for (const p of state.people) {
      if (p.managerId && frontier.includes(p.managerId) && !seen.has(p.id)) {
        seen.add(p.id);
        next.push(p.id);
        if (p.status === "active") out.push(p);
      }
    }
    frontier = next;
  }
  return out;
};

/**
 * The people a viewer may see (request: "managers see their direct and indirect
 * reports; admins see everything"). An employee sees only themself.
 */
export const visiblePeople = (state: DemoState, viewer: Person): Person[] =>
  viewer.role === "admin" ? state.people.filter((p) => p.status === "active")
  : viewer.role === "manager" ? allReports(state, viewer.id)
  : [viewer];

// ---- Assignments ------------------------------------------------------------

/** The status screens show. "Past due" comes from the due date and the real clock. */
export const assignmentStatus = (a: Assignment, now: number = Date.now()): AssignmentStatus =>
  a.progress === "completed" ? "completed"
  : new Date(a.dueDate).getTime() < now ? "pastDue"
  : a.progress;

/** A person's current assignments (history rows replaced by a newer one are left out). */
export const assignmentsFor = (state: DemoState, personId: string): Assignment[] =>
  state.assignments.filter((a) => a.personId === personId && !a.superseded);

export interface ComplianceSummary {
  total: number;
  completed: number;
  pastDue: number;
  /** Assigned and not yet due. */
  open: number;
  /** Share of assigned trainings that are current (completed, or not yet due), 0 to 100. */
  percent: number;
}

/**
 * Training compliance for a set of people: an assigned training counts against
 * compliance only when it is past due.
 */
export const complianceFor = (state: DemoState, people: Person[], now: number = Date.now()): ComplianceSummary => {
  const ids = new Set(people.map((p) => p.id));
  let total = 0;
  let completed = 0;
  let pastDue = 0;
  for (const a of state.assignments) {
    if (a.superseded || !ids.has(a.personId)) continue;
    total++;
    const status = assignmentStatus(a, now);
    if (status === "completed") completed++;
    else if (status === "pastDue") pastDue++;
  }
  return { total, completed, pastDue, open: total - completed - pastDue, percent: total ? Math.round(((total - pastDue) / total) * 100) : 100 };
};

/** Past due assignments for a set of people, most overdue first. */
export const pastDueFor = (state: DemoState, people: Person[], now: number = Date.now()): Assignment[] => {
  const ids = new Set(people.map((p) => p.id));
  return state.assignments
    .filter((a) => !a.superseded && ids.has(a.personId) && assignmentStatus(a, now) === "pastDue")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
};

// ---- SOPs ---------------------------------------------------------------------

export const currentVersion = (sop: Sop) => sop.versions[sop.versions.length - 1];

/** SOPs whose current version this person is asked to sign and has not signed yet. */
export const sopsToSign = (state: DemoState, person: Person): Sop[] =>
  state.sops.filter((sop) => {
    if (!matchesAnyRule(person, sop.audience)) return false;
    const version = currentVersion(sop).number;
    return !state.signOffs.some((s) => s.sopId === sop.id && s.personId === person.id && s.version === version);
  });

// ---- Work orders ----------------------------------------------------------------

export const isCompleted = (wo: WorkOrder) => wo.status === COMPLETED_STATUS;
export const isPastDue = (wo: WorkOrder, now: number = Date.now()) => !isCompleted(wo) && new Date(wo.deadlineDate).getTime() < now;
export const ageInDays = (wo: WorkOrder, now: number = Date.now()) => Math.floor((now - new Date(wo.createdAt).getTime()) / DAY);

export interface WorkOrderCounts {
  pending: number;
  open: number;
  completed: number;
  total: number;
  emergency: number;
  pastDue: number;
  auditWo: number;
}

export const countWorkOrders = (orders: WorkOrder[], now: number = Date.now()): WorkOrderCounts => ({
  pending: orders.filter((w) => w.status === "Pending").length,
  open: orders.filter((w) => w.status === "Open").length,
  completed: orders.filter(isCompleted).length,
  total: orders.length,
  emergency: orders.filter((w) => w.priority === "Emergency" && !isCompleted(w)).length,
  pastDue: orders.filter((w) => isPastDue(w, now)).length,
  auditWo: orders.filter((w) => w.fromAudit).length,
});

export interface SiteDashboardRow extends WorkOrderCounts {
  name: string;
  auditsDueToday: number;
  auditsPastDue: number;
  areas: (WorkOrderCounts & { name: string; auditsDueToday: number; auditsPastDue: number })[];
}

/** Today's Site Dashboard: work orders for one site by Location, with its Areas. */
export const siteDashboardRows = (state: DemoState, siteId: string, now: number = Date.now()): SiteDashboardRow[] => {
  const site = siteById(state, siteId);
  if (!site) return [];
  const orders = state.workOrders.filter((w) => w.siteId === siteId);
  return site.locations.map((location) => {
    const inLocation = orders.filter((w) => w.location === location.name);
    const areas = location.areas.map((area) => ({
      name: area.name,
      ...countWorkOrders(inLocation.filter((w) => w.area === area.name), now),
      auditsDueToday: area.auditsDueToday,
      auditsPastDue: area.auditsPastDue,
    }));
    return {
      name: location.name,
      ...countWorkOrders(inLocation, now),
      auditsDueToday: areas.reduce((n, a) => n + a.auditsDueToday, 0),
      auditsPastDue: areas.reduce((n, a) => n + a.auditsPastDue, 0),
      areas,
    };
  });
};

// ---- Alert counts (the Today bell) --------------------------------------------------

/** Unacknowledged work order alerts for a person. */
export const workOrderAlertCount = (state: DemoState, personId: string): number =>
  state.alerts.filter((a) => a.recipientId === personId && !a.acknowledgedAt && a.kind.startsWith("workOrder")).length;

/** Today's "Activity Alerts" count: open trainings plus documents waiting for sign-off. */
export const activityAlertCount = (state: DemoState, person: Person): number =>
  assignmentsFor(state, person.id).filter((a) => a.progress !== "completed").length + sopsToSign(state, person).length;

// ---- Audits ---------------------------------------------------------------------

/** Average audit score across sites for the latest month in the data. */
export const latestAuditAverage = (state: DemoState): { month: string; score: number } | null => {
  if (!state.auditSummaries.length) return null;
  const month = state.auditSummaries.reduce((m, a) => (a.month > m ? a.month : m), "");
  const rows = state.auditSummaries.filter((a) => a.month === month);
  return { month, score: Math.round(rows.reduce((n, a) => n + a.score, 0) / rows.length) };
};
