import {
  COMPLETED_STATUS,
  NO_BACKUP_SITE_ID,
  PERSONA_IDS,
  ageInDays,
  approverFor,
  assignmentStatus,
  currentVersion,
  daysUntil,
  fullName,
  isAging,
  isAwaitingApproval,
  isCompleted,
  personById,
  siteById,
  sopsToSign,
  type Alert,
  type Assignment,
  type DemoState,
  type Lang,
  type Person,
  type Sop,
  type Training,
  type WorkOrder,
} from "@/domain";
import { formatDate, formatDateToday, translate, type StringKey } from "@/i18n";

/**
 * The two wordings of one alert (spec 4.4, the "second flip"): what BarnVista
 * sends today, and the short message the modernized version would send by
 * email, text and push. Rendered from the records by pure functions; nothing is
 * stored and nothing is sent.
 *
 * Today's wording is rebuilt from the discovery review's description of the
 * emails (what each carries and how it ends), not copied from the application.
 */

export const ALERT_EVENTS = ["workOrderApproval", "workOrderNew", "workOrderAging", "workOrderUpdated", "trainingDue", "trainingPastDue", "sopSignOff"] as const;
export type AlertEvent = (typeof ALERT_EVENTS)[number];

export const isAlertEvent = (v: string | null): v is AlertEvent => !!v && (ALERT_EVENTS as readonly string[]).includes(v);

/** The record an alert is about, and who receives it. */
export interface AlertSample {
  event: AlertEvent;
  recipient: Person | undefined;
  workOrder?: WorkOrder;
  training?: Training;
  assignment?: Assignment;
  sop?: Sop;
}

const newest = (orders: WorkOrder[]) => [...orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];

/** A real record from the demo data for each event, so the preview names real (invented) things. */
export const sampleFor = (state: DemoState, event: AlertEvent, workOrderId?: string | null): AlertSample => {
  const asked = workOrderId ? state.workOrders.find((w) => w.id === workOrderId) : undefined;
  const open = state.workOrders.filter((w) => !isCompleted(w));
  if (event.startsWith("workOrder")) {
    const wo =
      asked ??
      (event === "workOrderApproval" ? newest(open.filter(isAwaitingApproval))
        : event === "workOrderAging" ? open.find((w) => w.siteId === NO_BACKUP_SITE_ID && isAging(state, w)) ?? open.find((w) => isAging(state, w))
        : event === "workOrderUpdated" ? [...state.workOrders].filter(isCompleted).sort((a, b) => (b.archivedAt ?? "").localeCompare(a.archivedAt ?? ""))[0]
        : newest(open.filter((w) => w.approval.state === "approved"))) ??
      newest(state.workOrders);
    const site = siteById(state, wo?.siteId);
    const recipient =
      event === "workOrderApproval" && wo ? approverFor(state, wo)
        : event === "workOrderUpdated" ? personById(state, wo?.requestedById)
        : personById(state, site?.maintenancePrimaryId);
    return { event, workOrder: wo, recipient };
  }
  if (event === "sopSignOff") {
    const employee = personById(state, PERSONA_IDS.employee);
    const sop = (employee && sopsToSign(state, employee)[0]) ?? state.sops[0];
    return { event, sop, recipient: employee };
  }
  const published = new Set(state.trainings.filter((t) => t.status === "published").map((t) => t.id));
  const current = state.assignments.filter((a) => !a.superseded && published.has(a.trainingId));
  const mine = current.filter((a) => a.personId === PERSONA_IDS.employee);
  const wanted = event === "trainingPastDue" ? "pastDue" : null;
  const pick = (list: Assignment[]) =>
    list
      .filter((a) => (wanted ? assignmentStatus(a) === wanted : a.progress !== "completed" && assignmentStatus(a) !== "pastDue"))
      .sort((a, b) => (wanted ? a.dueDate.localeCompare(b.dueDate) : a.dueDate.localeCompare(b.dueDate)))[0];
  const assignment = pick(mine) ?? pick(current) ?? mine[0] ?? current[0];
  return {
    event,
    assignment,
    training: state.trainings.find((t) => t.id === assignment?.trainingId),
    recipient: personById(state, assignment?.personId),
  };
};

/** The event a stored alert stands for. */
export const eventOfAlert = (alert: Alert): AlertEvent =>
  alert.kind === "monthlyManagerNotice" ? "trainingDue" : (alert.kind as AlertEvent);

// ---- The modernized wording -------------------------------------------------------------

export interface ModernMessage {
  subject: string;
  /** The email body: two or three short lines. */
  lines: string[];
  /** The email's one button. */
  action: string;
  text: string;
  pushTitle: string;
  pushBody: string;
}

const name = (p: Person | undefined, lang: Lang) => (p ? fullName(p) : translate(lang, "al.unassigned"));

export const modernMessage = (state: DemoState, sample: AlertSample, lang: Lang, now: number = Date.now()): ModernMessage => {
  const t = (key: StringKey, vars?: Record<string, string | number>) => translate(lang, key, vars);
  const { event, workOrder: wo, training, assignment, sop } = sample;

  if (wo) {
    const site = siteById(state, wo.siteId);
    const lastNote = wo.statusHistory[wo.statusHistory.length - 1];
    const v = {
      number: wo.number,
      site: site?.name ?? "",
      area: wo.area,
      issue: wo.issue,
      asset: wo.asset,
      flag: wo.priority === "Emergency" ? t("al.m.flag.emergency") : "",
      due: t(wo.priority === "Emergency" ? "al.m.when.emergency" : "al.m.when.deadline", { deadline: formatDate(wo.deadlineDate, lang) }),
      deadline: formatDate(wo.deadlineDate, lang),
      requester: name(personById(state, wo.requestedById), lang),
      assignee: name(personById(state, wo.assignedToId), lang),
      status: t(`wo.status.${wo.status}` as StringKey),
      age: ageInDays(wo, now),
      updated: formatDate(wo.lastUpdated, lang),
      by: name(personById(state, lastNote?.byId), lang),
      backup: name(personById(state, site?.maintenanceBackupId), lang),
      note: wo.approval.note ?? "",
    };
    const kind =
      event === "workOrderUpdated"
        ? wo.status === COMPLETED_STATUS ? "completed" : wo.approval.state === "sentBack" ? "sentBack" : "status"
        : event === "workOrderApproval" ? "approval"
        : event === "workOrderAging" ? "aging"
        : "new";
    const key = (part: string) => `al.m.${kind}.${part}` as StringKey;
    return {
      subject: t(key("subject"), v),
      lines: [t(key("line1"), v), t(key("line2"), v)],
      action: t(kind === "approval" ? "al.m.action.review" : "al.m.action.open"),
      text: t(key("text"), v),
      pushTitle: t(key("pushTitle"), v),
      pushBody: t(key("pushBody"), v),
    };
  }

  if (sop) {
    const version = currentVersion(sop);
    const v = { title: sop.title, version: version.number, date: formatDate(version.publishedAt, lang) };
    return {
      subject: t("al.m.sop.subject", v),
      lines: [t("al.m.sop.line1", v), t("al.m.sop.line2", v)],
      action: t("al.m.action.sign"),
      text: t("al.m.sop.text", v),
      pushTitle: t("al.m.sop.pushTitle", v),
      pushBody: t("al.m.sop.pushBody", v),
    };
  }

  const days = assignment ? daysUntil(assignment.dueDate, now) : 0;
  const v = {
    title: training?.title[lang] ?? "",
    date: assignment ? formatDate(assignment.dueDate, lang) : "",
    days: Math.abs(days),
    minutes: Math.max(1, Math.round((training?.video.durationSeconds ?? 60) / 60)),
  };
  const kind = event === "trainingPastDue" ? "pastDue" : "due";
  const key = (part: string) => `al.m.${kind}.${part}` as StringKey;
  return {
    subject: t(key("subject"), v),
    lines: [t(key("line1"), v), t(training?.endTest ? "al.m.training.withTest" : "al.m.training.noTest", v)],
    action: t("al.m.action.start"),
    text: t(key("text"), v),
    pushTitle: t(key("pushTitle"), v),
    pushBody: t(key("pushBody"), v),
  };
};

/** One line for a stored alert (the work order's "Notifications" list): the push wording. */
export const alertLine = (state: DemoState, alert: Alert, lang: Lang): string => {
  const sample = sampleFor(state, eventOfAlert(alert), alert.workOrderId);
  const m = modernMessage(state, sample, lang);
  return `${m.pushTitle}. ${m.pushBody}`;
};

// ---- Today's wording (English only, as the current application is) --------------------------

export interface TodayMessage {
  /** "none": BarnVista sends nothing for this event today. */
  kind: "workOrderEmail" | "mondayEmail" | "none";
  subject?: string;
  /** Label / value rows of the work order email's block. */
  rows?: [label: string, value: string][];
  history?: string[];
  closing?: string[];
}

export const todayMessage = (state: DemoState, sample: AlertSample): TodayMessage => {
  const { event, workOrder: wo } = sample;
  if (event === "workOrderApproval") {
    // No review or approval step exists today: the work order is created and the emails go out.
    return { kind: "none" };
  }
  if (event === "workOrderAging") {
    // No rule for a work order that has been open too long: it waits in the list until someone filters for it.
    return { kind: "none" };
  }
  if (wo) {
    const site = siteById(state, wo.siteId);
    const who = (id: string | null | undefined) => {
      const p = personById(state, id);
      return p ? fullName(p) : "";
    };
    const verb = event === "workOrderUpdated" ? null : wo.assignedToId ? "has been assigned to you" : "has been created";
    const subject = `${verb ? "" : "UPDATED "}${wo.priority} Work Order #${wo.number} for ${site?.name ?? ""}${verb ? ` ${verb}` : ""}`;
    return {
      kind: "workOrderEmail",
      subject,
      rows: [
        ["Work Order", `#${wo.number}`],
        ["Site", site?.name ?? ""],
        ["Location / Area", `${wo.location} / ${wo.area}`],
        ["Asset", wo.asset],
        ["WO Type", wo.woType],
        ["Repair Type", wo.repairType],
        ["Description", wo.issue],
        ["Priority", wo.priority],
        ["Deadline Date", formatDateToday(wo.deadlineDate)],
        ["Responsible Party", who(wo.requestedById)],
        ["Created By", who(wo.requestedById)],
        ["Assigned To", who(wo.assignedToId)],
      ],
      history: wo.statusHistory.map((h) => `${formatDateToday(h.at)} - ${h.status} - ${who(h.byId) || "System"} - ${h.comments}`),
      closing: [
        "Please log in to BarnVista to view or update this work order.",
        "To leave a comment on this work order without logging in, click here.",
      ],
    };
  }
  return {
    kind: "mondayEmail",
    subject: "You have BarnVista Activity Alerts",
    closing: ["You have BarnVista Activity Alerts.", "Please log in to BarnVista to view your alerts."],
  };
};

/** The Today "Alerts" list's Alert Type and Alert text for a stored work order alert. */
// TBC: real option list (alert type names and the alert text live in the database)
export const todayAlertText = (state: DemoState, alert: Alert): { type: string; text: string } => {
  const wo = state.workOrders.find((w) => w.id === alert.workOrderId);
  const site = siteById(state, wo?.siteId);
  const label = wo ? `Work Order #${wo.number} for ${site?.name ?? ""}` : "Work Order";
  return {
    type: alert.kind === "workOrderNew" ? "New Work Order" : alert.kind === "workOrderApproval" ? "New Work Order" : alert.kind === "workOrderAging" ? "Work Order Past Due" : "Work Order Update",
    text:
      alert.kind === "workOrderNew" || alert.kind === "workOrderApproval" ? `${label} has been created.`
        : alert.kind === "workOrderAging" ? `${label} is past due.`
        : `${label} has been updated.`,
  };
};
