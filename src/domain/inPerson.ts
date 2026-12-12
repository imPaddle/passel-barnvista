import type { Assignment, DemoState, InPersonSession, Person, Training } from "./types";
import { allReports } from "./selectors";

/**
 * In-person training (spec 4.3, request item 14). A manager records a session
 * and checks who attended; each attendee gets a completed record. Attendees do
 * not log in and nobody signs: the manager's check is the record. A manager
 * can check only their own reports, direct and indirect; an admin, anyone.
 *
 * A session may count as one of the published trainings. Then each attendee's
 * assignment for it is completed and certified for that training's own period,
 * exactly as if they had passed it online. A session that counts as none is an
 * attendance record on the person's history.
 *
 * Today's nearest thing is "Mark As Read" with a Trainer: each attendee signs
 * in and marks the item read, and the trainer later approves each one
 * (`trainerApprovals`).
 */

const DAY = 86_400_000;

/** Who the viewer may record attendance for. */
export const attendeeChoices = (state: DemoState, viewer: Person): Person[] =>
  (viewer.role === "admin" ? state.people.filter((p) => p.status === "active" && p.id !== viewer.id) : allReports(state, viewer.id)).sort(
    (a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName),
  );

/** The sessions a viewer sees: all of them for an admin; for a manager, their own and any with one of their people in it. */
export const sessionsFor = (state: DemoState, viewer: Person): InPersonSession[] => {
  const mine = new Set(allReports(state, viewer.id).map((p) => p.id));
  return state.inPersonSessions
    .filter((s) => viewer.role === "admin" || s.recordedById === viewer.id || s.attendeeIds.some((id) => mine.has(id)))
    .sort((a, b) => b.date.localeCompare(a.date));
};

export interface AttendanceEffect {
  /** Has the training open: the session completes it. */
  completes: Person[];
  /** Already completed and still certified: attendance is recorded, nothing else changes. */
  alreadyCurrent: Person[];
  /** Not assigned the training: a completed record is added. */
  adds: Person[];
}

/** What checking these people would do to their records for the training the session counts as. */
export const attendanceEffect = (state: DemoState, trainingId: string | null | undefined, attendeeIds: string[]): AttendanceEffect => {
  const out: AttendanceEffect = { completes: [], alreadyCurrent: [], adds: [] };
  if (!trainingId) return out;
  const current = new Map(state.assignments.filter((a) => a.trainingId === trainingId && !a.superseded).map((a) => [a.personId, a]));
  for (const id of attendeeIds) {
    const person = state.people.find((p) => p.id === id);
    if (!person) continue;
    const have = current.get(id);
    (have ? (have.progress === "completed" ? out.alreadyCurrent : out.completes) : out.adds).push(person);
  }
  return out;
};

const completeBySession = (a: Assignment, training: Training, session: InPersonSession): Assignment => {
  const at = new Date(session.date).getTime();
  return {
    ...a,
    progress: "completed",
    readAt: a.readAt ?? session.date,
    completedAt: session.date,
    certifiedUntil: new Date(at + training.expirationDays * DAY).toISOString(),
    completedVia: "inPerson",
    inPersonSessionId: session.id,
  };
};

/** Give each newly checked attendee their completed record. */
const withAttendance = (state: DemoState, session: InPersonSession, newIds: string[]): DemoState => {
  const training = session.trainingId ? state.trainings.find((t) => t.id === session.trainingId) : undefined;
  if (!training || newIds.length === 0) return state;
  const effect = attendanceEffect(state, training.id, newIds);
  const completing = new Set(effect.completes.map((p) => p.id));
  const added: Assignment[] = effect.adds.map((p) =>
    completeBySession(
      {
        id: `a-ip-${session.id}-${p.id}`,
        personId: p.id,
        trainingId: training.id,
        assignedAt: session.date,
        dueDate: session.date,
        reason: "manual",
        progress: "notStarted",
        superseded: false,
        furthestSecond: 0,
        readAt: null,
        inVideoAnswers: {},
        attempts: [],
        completedAt: null,
        certifiedUntil: null,
      },
      training,
      session,
    ),
  );
  return {
    ...state,
    assignments: [
      ...state.assignments.map((a) => (a.trainingId === training.id && !a.superseded && completing.has(a.personId) && a.progress !== "completed" ? completeBySession(a, training, session) : a)),
      ...added,
    ],
  };
};

export interface NewSessionInput {
  title: string;
  category: string;
  /** "yyyy-mm-dd" */
  date: string;
  trainingId: string | null;
  materials: string[];
  attendeeIds: string[];
}

/** Record a session: the attendance list, and a completed record for each attendee when it counts as a training. */
export const recordSession = (state: DemoState, input: NewSessionInput, by: Person, now: number = Date.now()): { state: DemoState; id: string } => {
  const picked = new Date(`${input.date}T12:00:00`).getTime();
  const session: InPersonSession = {
    id: `ips-${now.toString(36)}`,
    title: input.title.trim(),
    category: input.category,
    // Never later than now: a session is recorded after it happened.
    date: new Date(Math.min(Number.isNaN(picked) ? now : picked, now)).toISOString(),
    materials: input.materials,
    recordedById: by.id,
    attendeeIds: input.attendeeIds,
    trainingId: input.trainingId,
    recordedAt: new Date(now).toISOString(),
  };
  const next = withAttendance({ ...state, inPersonSessions: [session, ...state.inPersonSessions] }, session, input.attendeeIds);
  return { state: next, id: session.id };
};

/** Add people who were missed to a recorded session. */
export const addAttendees = (state: DemoState, sessionId: string, personIds: string[]): DemoState => {
  const session = state.inPersonSessions.find((s) => s.id === sessionId);
  if (!session) return state;
  const fresh = personIds.filter((id) => !session.attendeeIds.includes(id));
  if (fresh.length === 0) return state;
  const updated: InPersonSession = { ...session, attendeeIds: [...session.attendeeIds, ...fresh] };
  return withAttendance({ ...state, inPersonSessions: state.inPersonSessions.map((s) => (s.id === sessionId ? updated : s)) }, updated, fresh);
};

/** The completed records a session produced (one per attendee, when the session counts as a training). */
export const sessionRecords = (state: DemoState, sessionId: string): Assignment[] => state.assignments.filter((a) => a.inPersonSessionId === sessionId);

// ---- Today's reading: Mark As Read with a Trainer -----------------------------------------------

export interface TrainerApproval {
  assignment: Assignment;
  training: Training;
  person: Person;
}

/**
 * Today's side of the same job: every "Mark As Read" that named this person as
 * Trainer and still waits for their Approve or Deny, one row per attendee.
 */
export const trainerApprovals = (state: DemoState, trainerId: string): TrainerApproval[] => {
  const out: TrainerApproval[] = [];
  for (const assignment of state.assignments) {
    if (assignment.superseded || assignment.readTrainerId !== trainerId || !assignment.readAt || assignment.readVerified != null) continue;
    const training = state.trainings.find((t) => t.id === assignment.trainingId);
    const person = state.people.find((p) => p.id === assignment.personId);
    if (training && person) out.push({ assignment, training, person });
  }
  return out.sort((a, b) => (b.assignment.readAt ?? "").localeCompare(a.assignment.readAt ?? ""));
};

export const setReadVerified = (state: DemoState, assignmentId: string, approved: boolean): DemoState => ({
  ...state,
  assignments: state.assignments.map((a) => (a.id === assignmentId ? { ...a, readVerified: approved } : a)),
});
