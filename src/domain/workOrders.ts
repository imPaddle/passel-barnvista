import type { Alert, AlertKind, DemoState, Person, Site, WorkOrder, WorkOrderPriority } from "./types";
import { COMPLETED_STATUS } from "./options";
import { ageInDays, isCompleted, isPastDue, personById, siteById, visiblePeople, fullName } from "./selectors";

/**
 * Work orders and the notification directory (plan/build-spec.md, section 4.4).
 * Pure functions over the demo state, used by both views: a work order
 * completed on the Today side is archived on the Modernized side, because both
 * call `setWorkOrderStatus`.
 *
 * The flow Passel described on the 2026-12-11 call: the farm manager creates a
 * work order -> review and approval -> tracking -> notification. Two things
 * here are the prototype's own and are labelled as questions on screen:
 *   - who approves (the site's maintenance primary, or an admin): plan Question 28
 *   - the biosecurity movement rule behind the day view: plan Question 27
 */

const DAY = 86_400_000;
const iso = (now: number) => new Date(now).toISOString();

// ---- Scope ------------------------------------------------------------------------

/** The sites whose work orders a viewer sees: every site for an admin; for a manager, where they and their people work. */
export const workOrderSiteIds = (state: DemoState, viewer: Person): Set<string> =>
  viewer.role === "admin"
    ? new Set(state.sites.map((s) => s.id))
    : new Set([viewer.siteId, ...visiblePeople(state, viewer).map((p) => p.siteId)]);

export const visibleWorkOrders = (state: DemoState, viewer: Person): WorkOrder[] => {
  const ids = workOrderSiteIds(state, viewer);
  return state.workOrders.filter((w) => ids.has(w.siteId));
};

// ---- Reading one work order ---------------------------------------------------------

export const isAwaitingApproval = (wo: WorkOrder) => !isCompleted(wo) && wo.approval.state === "awaiting";
export const isSentBack = (wo: WorkOrder) => !isCompleted(wo) && wo.approval.state === "sentBack";
export const isArchived = (wo: WorkOrder) => wo.archivedAt !== null;

/** "Aging": still not completed N days after it was created (N is a setting; plan Question 19). */
export const isAging = (state: DemoState, wo: WorkOrder, now: number = Date.now()) =>
  !isCompleted(wo) && ageInDays(wo, now) >= state.settings.agingDays;

export const daysPastDue = (wo: WorkOrder, now: number = Date.now()) =>
  isPastDue(wo, now) ? Math.max(1, Math.floor((now - new Date(wo.deadlineDate).getTime()) / DAY)) : 0;

/** Who may approve or send back a request: the site's maintenance primary, or an admin (the prototype's rule). */
export const canApprove = (state: DemoState, wo: WorkOrder, viewer: Person) =>
  viewer.role === "admin" || siteById(state, wo.siteId)?.maintenancePrimaryId === viewer.id;

/** The person a request waits on. */
export const approverFor = (state: DemoState, wo: WorkOrder): Person | undefined =>
  personById(state, siteById(state, wo.siteId)?.maintenancePrimaryId) ?? state.people.find((p) => p.role === "admin" && p.status === "active");

export type TrackerStepKey = "requested" | "approved" | "inProgress" | "completed";
export interface TrackerStep {
  key: TrackerStepKey;
  state: "done" | "current" | "todo" | "blocked";
  at: string | null;
  byId: string | null;
  /** The status in today's vocabulary, where the step has one (Pending / Open / Completed). */
  status?: string;
  note?: string;
}

/** The tracker: Requested -> Approved -> Pending / Open -> Completed, each with who and when. */
export const trackerSteps = (wo: WorkOrder): TrackerStep[] => {
  const opened = wo.statusHistory.find((h) => h.status === "Open");
  const completed = [...wo.statusHistory].reverse().find((h) => h.status === COMPLETED_STATUS);
  const approved = wo.approval.state === "approved";
  const done = isCompleted(wo);
  return [
    { key: "requested", state: "done", at: wo.createdAt, byId: wo.requestedById },
    {
      key: "approved",
      state: approved ? "done" : wo.approval.state === "sentBack" ? "blocked" : "current",
      at: wo.approval.at,
      byId: wo.approval.byId,
      note: wo.approval.state === "sentBack" ? wo.approval.note : undefined,
    },
    {
      key: "inProgress",
      state: done ? "done" : approved ? "current" : "todo",
      at: opened?.at ?? (approved ? wo.approval.at : null),
      byId: opened?.byId ?? (approved ? wo.assignedToId : null),
      status: done ? "Open" : approved ? wo.status : undefined,
    },
    { key: "completed", state: done ? "done" : "todo", at: completed?.at ?? null, byId: completed?.byId ?? null, status: done ? COMPLETED_STATUS : undefined },
  ];
};

/** Search across active and archived: number, issue, site, asset, area, type, assignee. */
export const searchWorkOrders = (state: DemoState, orders: WorkOrder[], query: string): WorkOrder[] => {
  const q = query.trim().toLowerCase();
  if (!q) return orders;
  return orders.filter((w) => {
    const assignee = personById(state, w.assignedToId);
    return [w.number, w.issue, siteById(state, w.siteId)?.name, w.asset, w.area, w.location, w.woType, w.repairType, w.status, assignee && fullName(assignee)]
      .some((v) => v && v.toLowerCase().includes(q));
  });
};

/** Most urgent first: Emergency, then the earliest deadline. */
export const byUrgency = (a: WorkOrder, b: WorkOrder) =>
  (a.priority === "Emergency" ? 0 : 1) - (b.priority === "Emergency" ? 0 : 1) || a.deadlineDate.localeCompare(b.deadlineDate) || a.number.localeCompare(b.number);

// ---- Alerts raised by work order events -----------------------------------------------

const withAlerts = (state: DemoState, wo: WorkOrder, kind: AlertKind, recipientIds: (string | null | undefined)[], now: number): Alert[] => {
  const unique = [...new Set(recipientIds.filter((id): id is string => !!id))];
  return [
    ...state.alerts,
    ...unique.map((recipientId, i): Alert => ({
      id: `al-${wo.id}-${kind}-${now}-${i}`,
      kind,
      recipientId,
      channels: ["email", "text", "push"],
      createdAt: iso(now),
      acknowledgedAt: null,
      workOrderId: wo.id,
    })),
  ];
};

/** The alerts a work order has raised, oldest first. */
export const alertsForWorkOrder = (state: DemoState, workOrderId: string): Alert[] =>
  state.alerts.filter((a) => a.workOrderId === workOrderId).sort((a, b) => a.createdAt.localeCompare(b.createdAt));

export const acknowledgeAlert = (state: DemoState, alertId: string, now: number = Date.now()): DemoState => ({
  ...state,
  alerts: state.alerts.map((a) => (a.id === alertId && !a.acknowledgedAt ? { ...a, acknowledgedAt: iso(now) } : a)),
});

// ---- Changing a work order ----------------------------------------------------------------

const replace = (state: DemoState, wo: WorkOrder, alerts: Alert[] = state.alerts): DemoState => ({
  ...state,
  workOrders: state.workOrders.map((w) => (w.id === wo.id ? wo : w)),
  alerts,
});

export interface NewWorkOrderInput {
  siteId: string;
  location: string;
  area: string;
  asset: string;
  issue: string;
  woType: string;
  repairType: string;
  priority: WorkOrderPriority;
  deadlineDate: string;
  specialInstructions?: string;
  /**
   * Base quote (no approval step; plan/delivery-backlog.md): the work order is
   * live when added, as today, and is assigned with today's Assigned To field.
   */
  live?: boolean;
  assignedToId?: string | null;
  /** Raised from a failed audit item (today's "Audit WO"). */
  fromAudit?: boolean;
}

/**
 * A farm manager raises a work order. It is recorded as Pending and waits for
 * approval; the approver (the site's maintenance primary) is told. Used by the
 * Today "Add work order" form too, which is how both views show the same record.
 */
export const createWorkOrder = (state: DemoState, { live = false, assignedToId = null, fromAudit = false, ...input }: NewWorkOrderInput, requester: Person, now: number = Date.now()): { state: DemoState; id: string } => {
  const number = String(Math.max(20417, ...state.workOrders.map((w) => Number(w.number) || 0)) + 1);
  const id = `wo-${number}`;
  const wo: WorkOrder = {
    id,
    number,
    ...input,
    status: "Pending",
    createdAt: iso(now),
    estimatedCompletionDate: null,
    assignedToId: live ? assignedToId : null,
    lastUpdated: iso(now),
    statusHistory: [{ status: "Pending", at: iso(now), byId: requester.id, comments: "Work order created." }],
    archivedAt: null,
    fromAudit,
    requestedById: requester.id,
    approval: live ? { state: "approved", byId: requester.id, at: iso(now) } : { state: "awaiting", byId: null, at: null },
  };
  const next = { ...state, workOrders: [...state.workOrders, wo] };
  if (live) {
    // No approval: the site's directory and the assignee hear about the new work order at once.
    const site = siteById(state, wo.siteId);
    return { state: { ...next, alerts: withAlerts(next, wo, "workOrderNew", [site?.maintenancePrimaryId, site?.maintenanceBackupId, wo.assignedToId], now) }, id };
  }
  return { state: { ...next, alerts: withAlerts(next, wo, "workOrderApproval", [approverFor(state, wo)?.id], now) }, id };
};

/** Approve a request: it is assigned (to the site's maintenance primary unless another person is named) and the directory is alerted. */
export const approveWorkOrder = (state: DemoState, id: string, approver: Person, assignToId?: string | null, now: number = Date.now()): DemoState => {
  const wo = state.workOrders.find((w) => w.id === id);
  if (!wo || wo.approval.state === "approved") return state;
  const site = siteById(state, wo.siteId);
  const assignedToId = assignToId ?? site?.maintenancePrimaryId ?? site?.maintenanceBackupId ?? null;
  const next: WorkOrder = {
    ...wo,
    approval: { state: "approved", byId: approver.id, at: iso(now) },
    assignedToId,
    lastUpdated: iso(now),
    statusHistory: [...wo.statusHistory, { status: wo.status, at: iso(now), byId: approver.id, comments: "Approved and assigned." }],
  };
  return replace(state, next, withAlerts(state, next, "workOrderNew", [site?.maintenancePrimaryId, site?.maintenanceBackupId, assignedToId], now));
};

/** Send a request back to the person who raised it, with a note. */
export const sendBackWorkOrder = (state: DemoState, id: string, approver: Person, note: string, now: number = Date.now()): DemoState => {
  const wo = state.workOrders.find((w) => w.id === id);
  if (!wo) return state;
  const next: WorkOrder = {
    ...wo,
    approval: { state: "sentBack", byId: approver.id, at: iso(now), note },
    lastUpdated: iso(now),
    statusHistory: [...wo.statusHistory, { status: wo.status, at: iso(now), byId: approver.id, comments: `Sent back: ${note}` }],
  };
  return replace(state, next, withAlerts(state, next, "workOrderUpdated", [wo.requestedById], now));
};

/** The requester answers the note and asks again. */
export const resubmitWorkOrder = (state: DemoState, id: string, by: Person, answer: string, now: number = Date.now()): DemoState => {
  const wo = state.workOrders.find((w) => w.id === id);
  if (!wo) return state;
  const next: WorkOrder = {
    ...wo,
    approval: { state: "awaiting", byId: null, at: null },
    specialInstructions: [wo.specialInstructions, answer].filter(Boolean).join(" "),
    lastUpdated: iso(now),
    statusHistory: [...wo.statusHistory, { status: wo.status, at: iso(now), byId: by.id, comments: `Resubmitted: ${answer}` }],
  };
  return replace(state, next, withAlerts(state, next, "workOrderApproval", [approverFor(state, wo)?.id], now));
};

/**
 * Change the status (Pending / Open / Completed). Completing a work order
 * archives it on its own (request: "Completed work orders are archived
 * automatically") and tells the person who raised it; moving it back out of
 * Completed returns it to the active list.
 */
export const setWorkOrderStatus = (state: DemoState, id: string, status: string, by: Person, comments = "", now: number = Date.now()): DemoState => {
  const wo = state.workOrders.find((w) => w.id === id);
  if (!wo || wo.status === status) return state;
  const completing = status === COMPLETED_STATUS;
  const next: WorkOrder = {
    ...wo,
    status,
    lastUpdated: iso(now),
    archivedAt: completing ? iso(now) : null,
    estimatedCompletionDate: completing ? iso(now) : wo.estimatedCompletionDate,
    // Today has no approval step: a status moved by hand on the Today side counts as approved.
    approval: wo.approval.state === "approved" ? wo.approval : { state: "approved", byId: by.id, at: iso(now) },
    assignedToId: wo.assignedToId ?? siteById(state, wo.siteId)?.maintenancePrimaryId ?? null,
    statusHistory: [...wo.statusHistory, { status, at: iso(now), byId: by.id, comments: comments || (completing ? "Completed." : status === "Open" ? "Work started." : "Status updated.") }],
  };
  return replace(state, next, withAlerts(state, next, "workOrderUpdated", [wo.requestedById === by.id ? null : wo.requestedById], now));
};

/** Undo for the "completed and archived" toast: put the record back exactly as it was and drop the alerts the change raised. */
export const restoreWorkOrder = (state: DemoState, previous: WorkOrder, alertIdsBefore: Set<string>): DemoState => ({
  ...state,
  workOrders: state.workOrders.map((w) => (w.id === previous.id ? previous : w)),
  alerts: state.alerts.filter((a) => a.workOrderId !== previous.id || alertIdsBefore.has(a.id)),
});

export const setWorkOrderPriority = (state: DemoState, id: string, priority: WorkOrderPriority, by: Person, now: number = Date.now()): DemoState => {
  const wo = state.workOrders.find((w) => w.id === id);
  if (!wo || wo.priority === priority) return state;
  return replace(state, {
    ...wo,
    priority,
    lastUpdated: iso(now),
    statusHistory: [...wo.statusHistory, { status: wo.status, at: iso(now), byId: by.id, comments: `Priority changed to ${priority}.` }],
  });
};

// ---- Notification directory -----------------------------------------------------------------

/** The people offered as maintenance primary or backup. */
export const maintenancePeople = (state: DemoState): Person[] =>
  state.people
    .filter((p) => p.department === "Maintenance" && p.status === "active")
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));

export const setSiteContact = (state: DemoState, siteId: string, field: "maintenancePrimaryId" | "maintenanceBackupId", personId: string | null): DemoState => ({
  ...state,
  sites: state.sites.map((s) => (s.id === siteId ? { ...s, [field]: personId } : s)),
});

export const setAgingDays = (state: DemoState, agingDays: number): DemoState => ({
  ...state,
  settings: { ...state.settings, agingDays: Math.min(60, Math.max(1, Math.round(agingDays) || 1)) },
});

export interface DirectoryRow {
  site: Site;
  primary: Person | undefined;
  backup: Person | undefined;
  outstanding: number;
  aging: number;
  /** What is wrong with the row, if anything. */
  gap: "noPrimary" | "noBackup" | "same" | null;
}

export const directoryRows = (state: DemoState, now: number = Date.now()): DirectoryRow[] =>
  state.sites.map((site) => {
    const orders = state.workOrders.filter((w) => w.siteId === site.id && !isCompleted(w));
    return {
      site,
      primary: personById(state, site.maintenancePrimaryId),
      backup: personById(state, site.maintenanceBackupId),
      outstanding: orders.length,
      aging: orders.filter((w) => isAging(state, w, now)).length,
      gap: !site.maintenancePrimaryId ? "noPrimary" : !site.maintenanceBackupId ? "noBackup" : site.maintenancePrimaryId === site.maintenanceBackupId ? "same" : null,
    };
  });

// ---- The maintenance day view ("plan my day") ---------------------------------------------------

/**
 * INVENTED RULE, a placeholder until Passel describes the real one (plan
 * Question 27). Sites sit in a health tier by site type; within one day a
 * person may move down the tiers freely, but entering a higher-health site
 * after a lower-health one needs downtime first. Sites without animals have no
 * tier and never raise a flag.
 */
// TBC: real biosecurity movement rules (plan Question 27)
export const SITE_TIER_BY_TYPE: Record<string, number | null> = {
  "Sow Farm": 1,
  "Gilt Developer": 1,
  Nursery: 2,
  Finisher: 3,
  "Feed Mill": null,
  "Truck Wash": null,
  Shop: null,
  Office: null,
};

export const siteTier = (site: Site): number | null => SITE_TIER_BY_TYPE[site.siteType] ?? null;

export type DayOrder = "priority" | "biosecurity";

export interface DayStop {
  site: Site;
  tier: number | null;
  orders: WorkOrder[];
  /** Set when arriving here breaks the movement rule: the lower-health site already visited today. */
  conflictWith: Site | null;
}

export interface DayPlan {
  stops: DayStop[];
  conflicts: number;
  orders: number;
  emergencies: number;
  /** In biosecurity order: emergencies that end up later in the day than priority order would put them. */
  delayedEmergencies: { order: WorkOrder; stop: number; priorityStop: number }[];
}

/** The work a maintenance person has on their plate: approved, assigned to them, not completed. */
export const dayOrdersFor = (state: DemoState, personId: string): WorkOrder[] =>
  state.workOrders.filter((w) => w.assignedToId === personId && !isCompleted(w) && w.approval.state === "approved").sort(byUrgency);

const stopsInOrder = (state: DemoState, orders: WorkOrder[], order: DayOrder): DayStop[] => {
  const stops: DayStop[] = [];
  for (const wo of orders) {
    const existing = stops.find((s) => s.site.id === wo.siteId);
    if (existing) existing.orders.push(wo);
    else {
      const site = siteById(state, wo.siteId);
      if (site) stops.push({ site, tier: siteTier(site), orders: [wo], conflictWith: null });
    }
  }
  // Biosecurity first: highest-health sites first, sites without animals last; ties keep their priority order.
  const arranged = order === "biosecurity" ? stops.map((s, i) => ({ s, i })).sort((a, b) => (a.s.tier ?? 99) - (b.s.tier ?? 99) || a.i - b.i).map((x) => x.s) : stops;
  let lowest: DayStop | null = null;
  for (const stop of arranged) {
    if (stop.tier === null) continue;
    if (lowest && lowest.tier! > stop.tier) stop.conflictWith = lowest.site;
    if (!lowest || stop.tier > lowest.tier!) lowest = stop;
  }
  return arranged;
};

/**
 * The day for one maintenance person, weighing priority against biosecurity
 * movement. "priority": most urgent work first, flagging each move that breaks
 * the rule. "biosecurity": the same stops reordered so no move breaks it,
 * saying which emergencies wait longer as a result.
 */
export const dayPlan = (state: DemoState, personId: string, order: DayOrder): DayPlan => {
  const orders = dayOrdersFor(state, personId);
  const stops = stopsInOrder(state, orders, order);
  const byPriority = order === "priority" ? stops : stopsInOrder(state, orders, "priority");
  const delayedEmergencies =
    order === "biosecurity"
      ? orders
          .filter((w) => w.priority === "Emergency")
          .map((w) => ({ order: w, stop: stops.findIndex((s) => s.site.id === w.siteId), priorityStop: byPriority.findIndex((s) => s.site.id === w.siteId) }))
          .filter((x) => x.stop > x.priorityStop)
      : [];
  return {
    stops,
    conflicts: stops.filter((s) => s.conflictWith).length,
    orders: orders.length,
    emergencies: orders.filter((w) => w.priority === "Emergency").length,
    delayedEmergencies,
  };
};

/** Maintenance people with work on their plate, busiest first (the day view's picker). */
export const dayViewPeople = (state: DemoState): { person: Person; orders: number; conflicts: number }[] =>
  maintenancePeople(state)
    .map((person) => ({ person, orders: dayOrdersFor(state, person.id).length, conflicts: dayPlan(state, person.id, "priority").conflicts }))
    .sort((a, b) => b.orders - a.orders || a.person.lastName.localeCompare(b.person.lastName));

// ---- Today-side panels on the Site Dashboard (illustrative figures) ------------------------------

/** "Work Order $ Totals": WO Type, # of WOs, Invoiced Amount. Amounts are invented from the work order number. */
export const workOrderTotalsByType = (state: DemoState, siteId: string): { woType: string; count: number; invoiced: number }[] => {
  const orders = state.workOrders.filter((w) => w.siteId === siteId);
  return [...new Set(orders.map((w) => w.woType))].sort().map((woType) => {
    const ofType = orders.filter((w) => w.woType === woType);
    return {
      woType,
      count: ofType.length,
      invoiced: ofType.filter(isCompleted).reduce((n, w) => n + 85 + ((Number(w.number) * 37) % 640), 0),
    };
  });
};

/** "Audits" panel: one invented row per area with an audit due or past due. */
export const siteAuditRows = (state: DemoState, siteId: string, now: number = Date.now()): { key: string; deadline: string; description: string; responsibleId: string | null; pastDue: boolean }[] => {
  const site = siteById(state, siteId);
  if (!site) return [];
  const responsible = state.people.find((p) => p.siteId === siteId && p.role === "manager" && p.status === "active")?.id ?? null;
  const midnight = new Date(now);
  midnight.setHours(0, 0, 0, 0);
  // The audits of this site whose target date is past or within the week (the Audits area's own records).
  return state.auditTargets
    .filter((t) => t.siteId === siteId && new Date(t.nextTargetDate).getTime() < midnight.getTime() + 8 * DAY)
    .map((t) => ({
      key: t.id,
      deadline: t.nextTargetDate,
      description: state.auditForms.find((f) => f.id === t.formId)?.title.en ?? "",
      responsibleId: responsible,
      pastDue: new Date(t.nextTargetDate).getTime() < midnight.getTime(),
    }))
    .sort((a, b) => a.deadline.localeCompare(b.deadline));
};
