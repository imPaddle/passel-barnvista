import type { Assignment, AssignmentStatus, DemoState, GroupField, Person, Training } from "./types";
import { groupValue } from "./groups";
import { allReports, assignmentStatus, countWorkOrders, daysUntil, isCompleted, visiblePeople, type WorkOrderCounts } from "./selectors";

/**
 * Dashboards and reports (plan/build-spec.md, section 4.6). Pure functions
 * behind the compliance dashboard; both views read the same records.
 *
 * Two measures exist and they are not the same number:
 *   - "Complete" here = the training is finished (`progress === "completed"`).
 *     Assigned = Complete + Not complete. This is the view a bonus rule would
 *     rely on (plan Question 31).
 *   - Home's "compliance" = the share of assigned trainings that are not past
 *     due (`complianceFor`), so a training assigned yesterday does not count
 *     against anyone yet.
 */

export interface DashboardFilters {
  department: string[];
  /** Site ids. */
  location: string[];
  /** Manager person ids: people who report to them directly. */
  manager: string[];
  jobTitle: string[];
  trainingIds: string[];
  categories: string[];
}

export const NO_FILTERS: DashboardFilters = { department: [], location: [], manager: [], jobTitle: [], trainingIds: [], categories: [] };

export const GROUP_FIELDS: GroupField[] = ["department", "location", "manager", "jobTitle"];

export const activeFilterCount = (f: DashboardFilters): number =>
  f.department.length + f.location.length + f.manager.length + f.jobTitle.length + f.trainingIds.length + f.categories.length;

/** The viewer's people (admin: everyone; manager: direct and indirect reports), narrowed by the group filters. */
export const dashboardPeople = (state: DemoState, viewer: Person, filters: DashboardFilters = NO_FILTERS): Person[] =>
  visiblePeople(state, viewer).filter((p) =>
    GROUP_FIELDS.every((field) => {
      const values = filters[field];
      if (!values.length) return true;
      const value = groupValue(p, field);
      return value !== null && values.includes(value);
    }),
  );

export interface DashboardRow {
  assignment: Assignment;
  person: Person;
  training: Training;
  status: AssignmentStatus;
  /** Whole days past the due date; 0 when not past due. */
  daysPastDue: number;
}

/** One row per current assignment of a published training, for the given people and training filters. */
export const dashboardRows = (state: DemoState, people: Person[], filters: DashboardFilters = NO_FILTERS, now: number = Date.now()): DashboardRow[] => {
  const byId = new Map(people.map((p) => [p.id, p]));
  const trainings = new Map(state.trainings.filter((t) => t.status === "published").map((t) => [t.id, t]));
  const rows: DashboardRow[] = [];
  for (const assignment of state.assignments) {
    if (assignment.superseded) continue;
    const person = byId.get(assignment.personId);
    const training = trainings.get(assignment.trainingId);
    if (!person || !training) continue;
    if (filters.trainingIds.length && !filters.trainingIds.includes(training.id)) continue;
    if (filters.categories.length && !filters.categories.includes(training.category)) continue;
    const status = assignmentStatus(assignment, now);
    rows.push({ assignment, person, training, status, daysPastDue: status === "pastDue" ? Math.max(1, -daysUntil(assignment.dueDate, now)) : 0 });
  }
  return rows;
};

export interface CompletionSummary {
  assigned: number;
  complete: number;
  /** Everything that is not complete: past due plus not yet due. */
  notComplete: number;
  pastDue: number;
  notYetDue: number;
  /** Share complete, 0 to 100. */
  percent: number;
  /** How many different people are behind the not-complete rows. */
  peopleNotComplete: number;
}

export const summarize = (rows: DashboardRow[]): CompletionSummary => {
  let complete = 0;
  let pastDue = 0;
  const people = new Set<string>();
  for (const r of rows) {
    if (r.status === "completed") complete++;
    else {
      people.add(r.person.id);
      if (r.status === "pastDue") pastDue++;
    }
  }
  const assigned = rows.length;
  const notComplete = assigned - complete;
  return { assigned, complete, notComplete, pastDue, notYetDue: notComplete - pastDue, percent: assigned ? Math.round((complete / assigned) * 100) : 0, peopleNotComplete: people.size };
};

/** The list behind "Not complete": past due first (most overdue first), then by due date. */
export const notCompleteRows = (rows: DashboardRow[]): DashboardRow[] =>
  rows
    .filter((r) => r.status !== "completed")
    .sort((a, b) => b.daysPastDue - a.daysPastDue || a.assignment.dueDate.localeCompare(b.assignment.dueDate) || a.person.lastName.localeCompare(b.person.lastName));

export const completeRows = (rows: DashboardRow[]): DashboardRow[] =>
  rows.filter((r) => r.status === "completed").sort((a, b) => (b.assignment.completedAt ?? "").localeCompare(a.assignment.completedAt ?? ""));

export interface GroupCompletion extends CompletionSummary {
  /** The group value: department name, site id, manager id or job title. */
  value: string;
  people: number;
}

/** Completion per value of one grouping field, least complete first. */
export const completionByGroup = (rows: DashboardRow[], field: GroupField): GroupCompletion[] => {
  const buckets = new Map<string, DashboardRow[]>();
  for (const r of rows) {
    const value = groupValue(r.person, field);
    if (value === null) continue;
    const list = buckets.get(value);
    if (list) list.push(r);
    else buckets.set(value, [r]);
  }
  return [...buckets.entries()]
    .map(([value, list]) => ({ value, people: new Set(list.map((r) => r.person.id)).size, ...summarize(list) }))
    .sort((a, b) => a.percent - b.percent || b.assigned - a.assigned);
};

// ---- Test scores ----------------------------------------------------------------

export interface ScoreSummary {
  key: string;
  /** Tests taken (assignments with at least one attempt). */
  tests: number;
  /** Average of the latest score on each test, 0 to 100. */
  average: number;
  /** Failed attempts on record. */
  failedAttempts: number;
}

const scoreOf = (key: string, list: DashboardRow[]): ScoreSummary => {
  const latest = list.map((r) => r.assignment.attempts[r.assignment.attempts.length - 1].score);
  return {
    key,
    tests: list.length,
    average: Math.round(latest.reduce((n, s) => n + s, 0) / latest.length),
    failedAttempts: list.reduce((n, r) => n + r.assignment.attempts.filter((a) => !a.passed).length, 0),
  };
};

export type ScoreGrouping = "person" | "training" | GroupField;

/** Test scores by individual, by training or by group, lowest average first. Rows without an attempt are left out. */
export const testScores = (rows: DashboardRow[], by: ScoreGrouping): ScoreSummary[] => {
  const buckets = new Map<string, DashboardRow[]>();
  for (const r of rows) {
    if (!r.assignment.attempts.length) continue;
    const key = by === "person" ? r.person.id : by === "training" ? r.training.id : groupValue(r.person, by);
    if (key === null) continue;
    const list = buckets.get(key);
    if (list) list.push(r);
    else buckets.set(key, [r]);
  }
  return [...buckets.entries()].map(([key, list]) => scoreOf(key, list)).sort((a, b) => a.average - b.average || b.tests - a.tests);
};

// ---- Work orders and audits (tiles) ------------------------------------------------

/** The sites a viewer's dashboard covers: every site for an admin, the sites their people work at for a manager. */
export const dashboardSiteIds = (state: DemoState, people: Person[], viewer: Person): Set<string> =>
  viewer.role === "admin" && people.length === visiblePeople(state, viewer).length
    ? new Set(state.sites.map((s) => s.id))
    : new Set(people.map((p) => p.siteId));

export interface WorkOrderSummary extends WorkOrderCounts {
  outstanding: number;
  /** Completed in the last 30 days. */
  completedRecently: number;
  /** Share of all work orders on record that are completed, 0 to 100. */
  completionPercent: number;
  bySite: { siteId: string; outstanding: number; pastDue: number }[];
}

export const workOrderSummary = (state: DemoState, siteIds: Set<string>, now: number = Date.now()): WorkOrderSummary => {
  const orders = state.workOrders.filter((w) => siteIds.has(w.siteId));
  const counts = countWorkOrders(orders, now);
  const outstandingOrders = orders.filter((w) => !isCompleted(w));
  const bySite = [...siteIds]
    .map((siteId) => {
      const here = outstandingOrders.filter((w) => w.siteId === siteId);
      return { siteId, outstanding: here.length, pastDue: countWorkOrders(here, now).pastDue };
    })
    .filter((s) => s.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding || b.pastDue - a.pastDue);
  return {
    ...counts,
    outstanding: outstandingOrders.length,
    completedRecently: orders.filter((w) => isCompleted(w) && w.archivedAt && now - new Date(w.archivedAt).getTime() <= 30 * 86_400_000).length,
    completionPercent: orders.length ? Math.round((counts.completed / orders.length) * 100) : 0,
    bySite,
  };
};

/** Average audit score per month for the given sites, oldest month first. */
export const auditTrend = (state: DemoState, siteIds: Set<string>): { month: string; score: number }[] => {
  const months = new Map<string, number[]>();
  for (const a of state.auditSummaries) {
    if (!siteIds.has(a.siteId)) continue;
    const list = months.get(a.month);
    if (list) list.push(a.score);
    else months.set(a.month, [a.score]);
  }
  return [...months.entries()]
    .map(([month, scores]) => ({ month, score: Math.round(scores.reduce((n, s) => n + s, 0) / scores.length) }))
    .sort((a, b) => a.month.localeCompare(b.month));
};

// ---- Monthly manager notice ----------------------------------------------------------

export interface ManagerNotice {
  manager: Person;
  people: number;
  /** Past due, most overdue first. */
  pastDue: DashboardRow[];
  /** Not complete and due within the next 30 days, soonest first. */
  upcoming: DashboardRow[];
}

/** People who would receive the monthly notice: anyone with at least one report, within the viewer's scope (the viewer included). */
export const noticeManagers = (state: DemoState, viewer: Person): Person[] => {
  const scope = new Set([viewer.id, ...visiblePeople(state, viewer).map((p) => p.id)]);
  return state.people
    .filter((p) => p.status === "active" && scope.has(p.id) && state.people.some((r) => r.managerId === p.id && r.status === "active"))
    .sort((a, b) => a.lastName.localeCompare(b.lastName));
};

/** The monthly notice for one manager: upcoming and past due trainings for their direct and indirect reports. */
export const managerNotice = (state: DemoState, manager: Person, now: number = Date.now()): ManagerNotice => {
  const people = allReports(state, manager.id);
  const open = notCompleteRows(dashboardRows(state, people, NO_FILTERS, now));
  return {
    manager,
    people: people.length,
    pastDue: open.filter((r) => r.status === "pastDue"),
    upcoming: open
      .filter((r) => r.status !== "pastDue" && daysUntil(r.assignment.dueDate, now) <= 30)
      .sort((a, b) => a.assignment.dueDate.localeCompare(b.assignment.dueDate)),
  };
};

// ---- Today side ------------------------------------------------------------------------

export interface AdminDashboardRow extends WorkOrderCounts {
  key: string;
  name: string;
  isDivision: boolean;
  auditsDueToday: number;
  auditsPastDue: number;
  alerts: number;
  /** Open tests. */
  test: number;
  /** Protocol / Training items not yet marked as read. */
  pt: number;
}

/**
 * Today's Admin Dashboard: one row per Division, then its Sites, with the work
 * order columns plus Alerts, Test and P/T. `mine` narrows it to the viewer's
 * own tasks (the "My Tasks" table); otherwise it is the "Overview".
 */
export const adminDashboardRows = (state: DemoState, viewer: Person, mine: boolean, now: number = Date.now()): AdminDashboardRow[] => {
  const tests = new Set(state.trainings.filter((t) => t.status === "published" && t.endTest).map((t) => t.id));
  const peopleAt = (siteId: string) => state.people.filter((p) => p.status === "active" && p.siteId === siteId && (!mine || p.id === viewer.id));
  const siteRow = (siteId: string, name: string): AdminDashboardRow => {
    const site = state.sites.find((s) => s.id === siteId)!;
    const orders = state.workOrders.filter((w) => w.siteId === siteId && (!mine || w.assignedToId === viewer.id));
    const orderIds = new Set(orders.map((w) => w.id));
    const ids = new Set(peopleAt(siteId).map((p) => p.id));
    const open = state.assignments.filter((a) => !a.superseded && ids.has(a.personId) && a.progress !== "completed");
    const areas = site.locations.flatMap((l) => l.areas);
    return {
      key: siteId,
      name,
      isDivision: false,
      ...countWorkOrders(orders, now),
      auditsDueToday: mine ? 0 : areas.reduce((n, a) => n + a.auditsDueToday, 0),
      auditsPastDue: mine ? 0 : areas.reduce((n, a) => n + a.auditsPastDue, 0),
      alerts: state.alerts.filter((a) => !a.acknowledgedAt && a.workOrderId && orderIds.has(a.workOrderId) && (!mine || a.recipientId === viewer.id)).length,
      test: open.filter((a) => tests.has(a.trainingId)).length,
      pt: open.filter((a) => !a.readAt).length,
    };
  };
  const NUMERIC = ["pending", "open", "completed", "total", "emergency", "pastDue", "auditWo", "auditsDueToday", "auditsPastDue", "alerts", "test", "pt"] as const;
  const out: AdminDashboardRow[] = [];
  for (const division of [...new Set(state.sites.map((s) => s.division))].sort()) {
    const sites = state.sites.filter((s) => s.division === division).map((s) => siteRow(s.id, s.name));
    const total = { key: `div-${division}`, name: division, isDivision: true } as AdminDashboardRow;
    for (const k of NUMERIC) total[k] = sites.reduce((n, s) => n + s[k], 0);
    out.push(total, ...sites);
  }
  return out;
};

export interface OpenTestRow {
  key: string;
  person: Person;
  training: Training;
  dateAssigned: string;
  pastDueDate: string;
  pastDue: boolean;
  firstReportsTo: Person | undefined;
  secondReportsTo: Person | undefined;
}

/** Today's Open Tests Report: tests assigned and not yet passed, for the viewer's people. */
export const openTestsReport = (state: DemoState, viewer: Person, now: number = Date.now()): OpenTestRow[] =>
  dashboardRows(state, visiblePeople(state, viewer), NO_FILTERS, now)
    .filter((r) => r.training.endTest && r.status !== "completed")
    .map((r) => {
      const first = state.people.find((p) => p.id === r.person.managerId);
      return {
        key: r.assignment.id,
        person: r.person,
        training: r.training,
        dateAssigned: r.assignment.assignedAt,
        pastDueDate: r.assignment.dueDate,
        pastDue: r.status === "pastDue",
        firstReportsTo: first,
        secondReportsTo: first ? state.people.find((p) => p.id === first.managerId) : undefined,
      };
    })
    .sort((a, b) => a.person.lastName.localeCompare(b.person.lastName) || a.person.firstName.localeCompare(b.person.firstName) || a.pastDueDate.localeCompare(b.pastDueDate));
