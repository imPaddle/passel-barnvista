import type { Assignment, Attempt, DemoState, Person, Question, Sop, Training } from "./types";
import { assignmentsFor, currentVersion, personById, sopsToSign } from "./selectors";

/**
 * Taking a training (plan/build-spec.md, 4.1): pure functions over one
 * assignment, plus the Today-side reading of the same records. Both views
 * call these, so watching, answering and testing on one side shows on the
 * other. Nothing here touches React, storage or the clock except through `now`.
 */

const DAY = 86_400_000;

// ---- Questions and scoring ------------------------------------------------------

/** True when the picked choices are exactly the correct ones. */
export const isCorrectAnswer = (question: Question, choiceIds: string[]): boolean =>
  choiceIds.length === question.correctChoiceIds.length && question.correctChoiceIds.every((id) => choiceIds.includes(id));

export interface TestResult {
  /** Percent, 0 to 100. */
  score: number;
  passed: boolean;
  correctCount: number;
  total: number;
  /** Per question id: was it answered correctly. */
  byQuestion: Record<string, boolean>;
}

/** Score an end test: the share of questions answered exactly right, against the passing %. */
export const scoreTest = (training: Training, answers: Record<string, string[]>): TestResult => {
  const questions = training.endTest?.questions ?? [];
  const byQuestion: Record<string, boolean> = {};
  let correctCount = 0;
  for (const q of questions) {
    const ok = isCorrectAnswer(q, answers[q.id] ?? []);
    byQuestion[q.id] = ok;
    if (ok) correctCount++;
  }
  const score = questions.length ? Math.round((correctCount / questions.length) * 100) : 100;
  return { score, passed: score >= (training.endTest?.passingPercent ?? 0), correctCount, total: questions.length, byQuestion };
};

/**
 * The answers behind an attempt. Attempts taken in the prototype carry them;
 * seeded attempts do not, so a plausible set is worked out from the score (the
 * last questions are the missed ones), which keeps "View Results" consistent
 * with the score on record.
 */
export const attemptAnswers = (training: Training, attempt: Attempt): Record<string, string[]> => {
  if (attempt.answers) return attempt.answers;
  const questions = training.endTest?.questions ?? [];
  const right = Math.round((attempt.score / 100) * questions.length);
  const out: Record<string, string[]> = {};
  questions.forEach((q, i) => {
    if (i < right) out[q.id] = q.correctChoiceIds;
    else {
      const wrong = q.choices.find((c) => !q.correctChoiceIds.includes(c.id));
      out[q.id] = wrong ? [wrong.id] : [];
    }
  });
  return out;
};

// ---- One assignment ---------------------------------------------------------------

/** A person's current assignment of a training, if they have one. */
export const currentAssignment = (state: DemoState, personId: string, trainingId: string): Assignment | undefined =>
  assignmentsFor(state, personId).find((a) => a.trainingId === trainingId);

export const videoWatched = (a: Assignment, training: Training): boolean => a.furthestSecond >= training.video.durationSeconds;

export const lastAttempt = (a: Assignment): Attempt | undefined => a.attempts[a.attempts.length - 1];

const complete = (a: Assignment, training: Training, now: number): Assignment => ({
  ...a,
  progress: "completed",
  completedAt: new Date(now).toISOString(),
  certifiedUntil: new Date(now + training.expirationDays * DAY).toISOString(),
});

/**
 * Record that the video has been watched up to `second`. Reaching the end
 * acknowledges the training; with no end test, that also completes it.
 */
export const watchTo = (a: Assignment, training: Training, second: number, now: number = Date.now()): Assignment => {
  const furthestSecond = Math.min(training.video.durationSeconds, Math.max(a.furthestSecond, Math.floor(second)));
  if (a.progress === "completed") return furthestSecond === a.furthestSecond ? a : { ...a, furthestSecond };
  const next: Assignment = { ...a, furthestSecond, progress: "inProgress" };
  if (furthestSecond < training.video.durationSeconds) return next;
  const read: Assignment = { ...next, readAt: next.readAt ?? new Date(now).toISOString() };
  return training.endTest ? read : complete(read, training, now);
};

/** Keep the first answer given to an in-video question (for learning; never scored). */
export const answerInVideo = (a: Assignment, breakpointId: string, choiceIds: string[], correct: boolean): Assignment =>
  a.inVideoAnswers[breakpointId] ? a : { ...a, inVideoAnswers: { ...a.inVideoAnswers, [breakpointId]: { choiceIds, correct } } };

/**
 * Record an end-test attempt. A fail is kept and the training stays due; a
 * pass completes the training and starts its certification period.
 */
export const addAttempt = (a: Assignment, training: Training, answers: Record<string, string[]>, now: number = Date.now()): Assignment => {
  const result = scoreTest(training, answers);
  const attempt: Attempt = { date: new Date(now).toISOString(), score: result.score, passed: result.passed, answers };
  const next: Assignment = { ...a, attempts: [...a.attempts, attempt], progress: a.progress === "completed" ? "completed" : "inProgress" };
  return result.passed && a.progress !== "completed" ? complete(next, training, now) : next;
};

/**
 * Today's "Mark As Read": an honor-system click. With no test attached, that
 * is all it takes to complete the training.
 */
export const markAsRead = (a: Assignment, training: Training, trainerId: string | null, now: number = Date.now()): Assignment => {
  if (a.readAt) return a;
  const read: Assignment = {
    ...a,
    readAt: new Date(now).toISOString(),
    readTrainerId: trainerId,
    progress: a.progress === "notStarted" ? "inProgress" : a.progress,
  };
  return training.endTest || a.progress === "completed" ? read : complete(read, training, now);
};

/** Apply a change to one assignment inside the state. */
export const withAssignment = (state: DemoState, assignmentId: string, fn: (a: Assignment) => Assignment): DemoState => ({
  ...state,
  assignments: state.assignments.map((a) => (a.id === assignmentId ? fn(a) : a)),
});

/** Average score across every attempt on a training's test (Today's Testing History header). */
export const averageScore = (state: DemoState, trainingId: string): number | null => {
  const scores = state.assignments.filter((a) => a.trainingId === trainingId).flatMap((a) => a.attempts.map((t) => t.score));
  return scores.length ? Math.round(scores.reduce((n, s) => n + s, 0) / scores.length) : null;
};

// ---- Today's reading of the same records ---------------------------------------------

/**
 * Today a training is two unconnected things: a Protocol/Training document to
 * "Mark As Read" and, separately, a test. Which documents ask for the Last 4
 * SSN box and a Trainer is set per document today; the prototype asks for both
 * on Safety items so the demo shows the pattern.
 */
// TBC: real option list (which documents require SSN / Trainer is per-document configuration)
export const readRequirements = (training: Training): { ssn: boolean; trainer: boolean } => {
  const required = training.category === "Safety";
  return { ssn: required, trainer: required };
};

/** A training's name on the Today side: always English (the current app has no Spanish). */
export const todayTitle = (training: Training): string => training.title.en;

/** Alert Type names as today's Activity Alerts grid shows them. */
// TBC: real option list (alert type names live in the database)
export const TODAY_ALERT_TYPES = { protocol: "Protocol/Training", testing: "Training/Testing" } as const;

export type TodayActivityAlert =
  | { key: string; type: "protocol"; training: Training; assignment: Assignment; alertDate: string; pastDueDate: string }
  | { key: string; type: "testing"; training: Training; assignment: Assignment; alertDate: string; pastDueDate: string }
  | { key: string; type: "document"; sop: Sop; alertDate: string; pastDueDate: null };

/**
 * A person's open Activity Alerts, as today's grid lists them: one row to
 * read each unread Protocol/Training item, a separate row for each test not
 * yet passed, and one row for each document waiting for sign-off.
 */
export const todayActivityAlerts = (state: DemoState, person: Person): TodayActivityAlert[] => {
  const rows: TodayActivityAlert[] = [];
  for (const assignment of assignmentsFor(state, person.id)) {
    if (assignment.progress === "completed") continue;
    const training = state.trainings.find((t) => t.id === assignment.trainingId);
    if (!training) continue;
    const base = { training, assignment, alertDate: assignment.assignedAt, pastDueDate: assignment.dueDate };
    if (!assignment.readAt) rows.push({ key: `p-${assignment.id}`, type: "protocol", ...base });
    if (training.endTest) rows.push({ key: `t-${assignment.id}`, type: "testing", ...base });
  }
  for (const sop of sopsToSign(state, person)) {
    rows.push({ key: `d-${sop.id}`, type: "document", sop, alertDate: currentVersion(sop).publishedAt, pastDueDate: null });
  }
  return rows.sort((a, b) => a.alertDate.localeCompare(b.alertDate));
};

/** Today's "Activity Alerts" count on the bell: the rows of the grid. */
export const activityAlertCount = (state: DemoState, person: Person): number => todayActivityAlerts(state, person).length;

/** Sign the current version of a document (today: "Mark As Read" on its alert row). */
export const signCurrentVersion = (state: DemoState, sopId: string, personId: string, now: number = Date.now()): DemoState => {
  const sop = state.sops.find((s) => s.id === sopId);
  if (!sop) return state;
  const version = currentVersion(sop).number;
  if (state.signOffs.some((s) => s.sopId === sopId && s.personId === personId && s.version === version)) return state;
  return { ...state, signOffs: [...state.signOffs, { sopId, version, personId, signedAt: new Date(now).toISOString() }] };
};

/**
 * The Trainer dropdown beside "Mark As Read". Today the list comes from the
 * person's Activity Function; the prototype offers the person's own chain of
 * managers.
 */
// TBC: real option list (trainers are set per Activity Function)
export const trainersFor = (state: DemoState, person: Person): Person[] => {
  const out: Person[] = [];
  let next = personById(state, person.managerId);
  while (next && out.length < 3 && !out.includes(next)) {
    out.push(next);
    next = personById(state, next.managerId);
  }
  return out;
};
