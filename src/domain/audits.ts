import type { AuditAnswer, AuditForm, AuditItem, AuditResult, AuditResultAnswer, AuditTarget, DemoState, Lang, Person, Site } from "./types";
import { AUDIT_FREQUENCY_DAYS } from "./options";
import { auditMonthlyAverage, auditPercent, siteById } from "./selectors";
import { createWorkOrder } from "./workOrders";

/**
 * Audits (Chat J). Pure functions behind `/audits`; both views read the same
 * records. An audit form (today: an Audit with its Standards) is done at a
 * site against a target date (`AuditTarget`), and each time it is done an
 * `AuditResult` is stored with its score ("Score: n/n", items passed over
 * items evaluated). Completing an audit moves the two target dates on by the
 * form's frequency. Field names are today's; every audit, site result and
 * score is invented.
 */

const DAY = 86_400_000;
const iso = (now: number) => new Date(now).toISOString();
const startOfDay = (now: number) => {
  const d = new Date(now);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export type AuditStatus = "pastDue" | "due" | "upcoming";

/** Past due before today; due from today through the next seven days. */
export const auditStatus = (target: AuditTarget, now: number = Date.now()): AuditStatus => {
  const next = new Date(target.nextTargetDate).getTime();
  const today = startOfDay(now);
  return next < today ? "pastDue" : next < today + 8 * DAY ? "due" : "upcoming";
};

export const auditFormById = (state: DemoState, id: string | null | undefined): AuditForm | undefined => state.auditForms.find((f) => f.id === id);

/** A site's results for one form, newest first. */
export const auditHistory = (state: DemoState, formId: string, siteId: string): AuditResult[] =>
  state.auditResults.filter((r) => r.formId === formId && r.siteId === siteId).sort((a, b) => b.takenDate.localeCompare(a.takenDate));

export interface AuditRow {
  target: AuditTarget;
  form: AuditForm;
  site: Site;
  status: AuditStatus;
  /** The latest result, when the audit has been done at this site. */
  last: AuditResult | undefined;
}

const STATUS_ORDER: Record<AuditStatus, number> = { pastDue: 0, due: 1, upcoming: 2 };

/** One row per audit and site: past due first (most overdue at the top), then due, then by target date. */
export const auditRows = (state: DemoState, now: number = Date.now()): AuditRow[] =>
  state.auditTargets
    .flatMap((target) => {
      const form = auditFormById(state, target.formId);
      const site = siteById(state, target.siteId);
      if (!form || !site || !form.active) return [];
      return [{ target, form, site, status: auditStatus(target, now), last: auditHistory(state, form.id, site.id)[0] }];
    })
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || a.target.nextTargetDate.localeCompare(b.target.nextTargetDate) || a.site.name.localeCompare(b.site.name));

// ---- Scoring ------------------------------------------------------------------------

export type AuditAnswers = Record<string, AuditResultAnswer>;

export interface AuditScore {
  answered: number;
  total: number;
  points: number;
  possible: number;
  percent: number;
  autoFailed: boolean;
}

/** The running score: items passed over items evaluated; "Not evaluated" is left out of both. */
export const scoreAudit = (form: AuditForm, answers: AuditAnswers): AuditScore => {
  let answered = 0;
  let points = 0;
  let possible = 0;
  let autoFailed = false;
  for (const item of form.items) {
    const a = answers[item.id]?.answer;
    if (!a) continue;
    answered++;
    if (a === "notEvaluated") continue;
    possible++;
    if (a === "pass") points++;
    else if (item.autoFail) autoFailed = true;
  }
  return { answered, total: form.items.length, points, possible, percent: auditPercent({ points, possible }), autoFailed };
};

// ---- Completing an audit ---------------------------------------------------------------

export interface CompleteAuditInput {
  targetId: string;
  /** "YYYY-MM-DD": today's Taken Date. */
  takenDate: string;
  answers: AuditAnswers;
  fromPaper: boolean;
}

/** Local noon of a "YYYY-MM-DD" date, so the day reads the same in any time zone the demo runs in. */
const noonOf = (date: string): number => {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(y, m - 1, d, 12).getTime();
};

/**
 * Save a completed audit: one result with its score, and the target dates move
 * on by the form's frequency from the day it was taken. Used by the Today
 * "Complete Audit" page too.
 */
export const completeAudit = (state: DemoState, input: CompleteAuditInput, by: Person, now: number = Date.now()): { state: DemoState; id: string } => {
  const target = state.auditTargets.find((t) => t.id === input.targetId);
  const form = target && auditFormById(state, target.formId);
  if (!target || !form) return { state, id: "" };
  const taken = Math.min(noonOf(input.takenDate), now);
  const score = scoreAudit(form, input.answers);
  const id = `ar-${target.id}-${now.toString(36)}`;
  // Keep only the answers to items the form still has.
  const answers = Object.fromEntries(form.items.flatMap((item) => (input.answers[item.id] ? [[item.id, input.answers[item.id]]] : [])));
  const result: AuditResult = {
    id,
    formId: form.id,
    siteId: target.siteId,
    takenDate: iso(taken),
    enteredAt: iso(now),
    enteredById: by.id,
    fromPaper: input.fromPaper,
    answers,
    points: score.points,
    possible: score.possible,
    autoFailed: score.autoFailed,
  };
  const days = AUDIT_FREQUENCY_DAYS[form.frequency] ?? 30;
  return {
    id,
    state: {
      ...state,
      auditResults: [...state.auditResults, result],
      auditTargets: state.auditTargets.map((t) => (t.id === target.id ? { ...t, lastTargetDate: t.nextTargetDate, nextTargetDate: iso(startOfDay(taken) + days * DAY + 12 * 3_600_000) } : t)),
    },
  };
};

/** Take a saved audit back out and restore its target dates (the toast's Undo). */
export const undoAudit = (state: DemoState, resultId: string, before: AuditTarget): DemoState => ({
  ...state,
  auditResults: state.auditResults.filter((r) => r.id !== resultId),
  auditTargets: state.auditTargets.map((t) => (t.id === before.id ? before : t)),
});

// ---- A work order from a failed item ----------------------------------------------------

/**
 * Raise a work order from a failed audit item: live when added (the base
 * quote has no approval step), WO Type "Corrective Action" (a real value),
 * marked as from an audit (today's "Audit WO"), assigned to the site's
 * maintenance primary. The issue is the item's own words.
 */
export const raiseAuditWorkOrder = (state: DemoState, form: AuditForm, siteId: string, item: AuditItem, notes: string, by: Person, now: number = Date.now()): { state: DemoState; id: string } => {
  const site = siteById(state, siteId);
  const location = site?.locations[0];
  return createWorkOrder(
    state,
    {
      siteId,
      location: location?.name ?? "",
      area: location?.areas[0]?.name ?? "",
      asset: "",
      issue: `${form.title.en}: ${item.text.en}${notes.trim() ? ` (${notes.trim()})` : ""}`,
      woType: "Corrective Action",
      repairType: "Equipment", // TBC: real option list (Repair Type); the auditor does not pick one
      priority: item.autoFail ? "Emergency" : "Deadline",
      deadlineDate: iso(now + (item.autoFail ? 1 : 7) * DAY),
      live: true,
      assignedToId: site?.maintenancePrimaryId ?? site?.maintenanceBackupId ?? null,
      fromAudit: true,
    },
    by,
    now,
  );
};

/** Record on a saved result that a work order was raised for one of its failed items. */
export const linkAuditWorkOrder = (state: DemoState, resultId: string, itemId: string, workOrderId: string): DemoState => ({
  ...state,
  auditResults: state.auditResults.map((r) => (r.id === resultId && r.answers[itemId] ? { ...r, answers: { ...r.answers, [itemId]: { ...r.answers[itemId], workOrderId } } } : r)),
});

/** Open work orders raised from this audit at this site (today's "Related Open Work Orders"). */
export const relatedAuditWorkOrders = (state: DemoState, formId: string, siteId: string) => {
  const ids = new Map<string, string>();
  for (const r of state.auditResults) {
    if (r.formId !== formId || r.siteId !== siteId) continue;
    for (const [itemId, a] of Object.entries(r.answers)) if (a.workOrderId) ids.set(a.workOrderId, itemId);
  }
  return state.workOrders.filter((w) => ids.has(w.id) && w.archivedAt === null).map((workOrder) => ({ workOrder, itemId: ids.get(workOrder.id)! }));
};

// ---- Editing a form's items --------------------------------------------------------------

const withItems = (state: DemoState, formId: string, fn: (items: AuditItem[]) => AuditItem[]): DemoState => ({
  ...state,
  auditForms: state.auditForms.map((f) => (f.id === formId ? { ...f, items: fn(f.items) } : f)),
});

/** A new item is the same text in both languages, as typed. */
export const addAuditItem = (state: DemoState, formId: string, text: string, now: number = Date.now()): DemoState =>
  withItems(state, formId, (items) => [...items, { id: `${formId}-i${now.toString(36)}`, text: { en: text, es: text }, autoFail: false }]);

/** Reword an item in one language; the other keeps what it had. */
export const setAuditItemText = (state: DemoState, formId: string, itemId: string, lang: Lang, text: string): DemoState =>
  withItems(state, formId, (items) => items.map((i) => (i.id === itemId ? { ...i, text: { ...i.text, [lang]: text } } : i)));

export const setAuditItemAutoFail = (state: DemoState, formId: string, itemId: string, autoFail: boolean): DemoState =>
  withItems(state, formId, (items) => items.map((i) => (i.id === itemId ? { ...i, autoFail } : i)));

export const moveAuditItem = (state: DemoState, formId: string, itemId: string, by: -1 | 1): DemoState =>
  withItems(state, formId, (items) => {
    const from = items.findIndex((i) => i.id === itemId);
    const to = from + by;
    if (from < 0 || to < 0 || to >= items.length) return items;
    const next = [...items];
    [next[from], next[to]] = [next[to], next[from]];
    return next;
  });

/** Remove an item from the form. Results already saved keep their score. */
export const removeAuditItem = (state: DemoState, formId: string, itemId: string): DemoState => withItems(state, formId, (items) => items.filter((i) => i.id !== itemId));

// ---- Results over time ---------------------------------------------------------------------

const RESULT_WINDOW_DAYS = 183;

const resultsFor = (state: DemoState, formId: string, siteId: string | null, now: number): AuditResult[] =>
  state.auditResults.filter((r) => r.formId === formId && (!siteId || r.siteId === siteId) && now - new Date(r.takenDate).getTime() <= RESULT_WINDOW_DAYS * DAY);

/** Average score by month for one audit, all sites or one. */
export const auditScoreTrend = (state: DemoState, formId: string, siteId: string | null, now: number = Date.now()) =>
  auditMonthlyAverage(resultsFor(state, formId, siteId, now), 6, now);

export interface RepeatFail {
  item: AuditItem;
  /** How many times the item failed in the window, and at which sites. */
  times: number;
  sites: Site[];
}

/** Items that failed more than once in the last six months (at more than one site, when all sites are in view), the widest spread first. */
export const repeatFails = (state: DemoState, formId: string, siteId: string | null, now: number = Date.now()): RepeatFail[] => {
  const form = auditFormById(state, formId);
  if (!form) return [];
  const results = resultsFor(state, formId, siteId, now);
  return form.items
    .map((item) => {
      const failed = results.filter((r) => r.answers[item.id]?.answer === "fail");
      const sites = [...new Set(failed.map((r) => r.siteId))].flatMap((id) => siteById(state, id) ?? []).sort((a, b) => a.name.localeCompare(b.name));
      return { item, times: failed.length, sites };
    })
    .filter((r) => r.times > 1 && (siteId !== null || r.sites.length > 1))
    .sort((a, b) => b.sites.length - a.sites.length || b.times - a.times);
};

/** Average score by site for one audit, the lowest first. */
export const auditScoreBySite = (state: DemoState, formId: string, now: number = Date.now()): { site: Site; score: number; audits: number }[] => {
  const bySite = new Map<string, number[]>();
  for (const r of resultsFor(state, formId, null, now)) {
    const list = bySite.get(r.siteId);
    if (list) list.push(auditPercent(r));
    else bySite.set(r.siteId, [auditPercent(r)]);
  }
  return [...bySite.entries()]
    .flatMap(([id, scores]) => {
      const site = siteById(state, id);
      return site ? [{ site, score: Math.round(scores.reduce((n, x) => n + x, 0) / scores.length), audits: scores.length }] : [];
    })
    .sort((a, b) => a.score - b.score || a.site.name.localeCompare(b.site.name));
};

export const ANSWER_ORDER: AuditAnswer[] = ["pass", "fail", "notEvaluated"];
