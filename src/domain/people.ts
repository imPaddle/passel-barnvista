import type { Assignment, DemoState, GroupField, ImportRun, InPersonSession, L10n, Lang, Person, PersonEvent, PersonEventType, PersonSource, Training } from "./types";
import { ACTIVITY_FUNCTION_BY_DEPARTMENT, JOB_TITLE_ES } from "./options";
import { fullName, siteById } from "./selectors";
import { groupValues, publishedTrainings, trainingsForPerson } from "./schedule";

/**
 * People and groups (spec 4.3, request items 12 and 13). The roster comes from
 * the weekly Paylocity file; a person can also be added by hand. Groups are not
 * stored: they are the four fields on the person, so a change to a field
 * changes the person's training on its own.
 *
 *  - Termination: the person is deactivated and every record is kept. What was
 *    still open is closed and labelled.
 *  - Rehire: training starts over. The earlier records are kept as history and
 *    a new onboarding window begins.
 *  - Transfer: the person picks up the new group's trainings. A training
 *    already completed that the new group also needs carries over (plan
 *    Question 8); an open training the new group does not need is closed.
 *
 * Pure functions: the People screen, the Today "Users" pages and the sample
 * import all call the same ones, so a change made anywhere shows everywhere.
 */

const DAY = 86_400_000;

/** A transfer's new trainings are due this many days after the move (the seed's own transfer uses the same). */
export const TRANSFER_DUE_DAYS = 30;

const iso = (ms: number) => new Date(ms).toISOString();

const blankAssignment = (id: string, personId: string, trainingId: string, reason: Assignment["reason"], assignedAt: number, dueAt: number): Assignment => ({
  id,
  personId,
  trainingId,
  assignedAt: iso(assignedAt),
  dueDate: iso(dueAt),
  reason,
  progress: "notStarted",
  superseded: false,
  furthestSecond: 0,
  readAt: null,
  inVideoAnswers: {},
  attempts: [],
  completedAt: null,
  certifiedUntil: null,
});

const event = (state: DemoState, personId: string, type: PersonEventType, source: PersonSource, byId: string | null, detail: L10n, now: number): PersonEvent => ({
  id: `pe-${now.toString(36)}-${state.personEvents.length}`,
  personId,
  type,
  at: iso(now),
  source,
  byId,
  detail,
});

const jobEs = (title: string) => JOB_TITLE_ES[title] ?? title;

/** "Site, Job title" in both languages (site names stay as they are). */
export const placeLabel = (state: DemoState, p: Pick<Person, "siteId" | "jobTitle">): L10n => {
  const site = siteById(state, p.siteId)?.name ?? "";
  return { en: `${site}, ${p.jobTitle}`, es: `${site}, ${jobEs(p.jobTitle)}` };
};

// ---- Reading ----------------------------------------------------------------------

export const personEvents = (state: DemoState, personId: string): PersonEvent[] =>
  state.personEvents.filter((e) => e.personId === personId).sort((a, b) => b.at.localeCompare(a.at));

export interface PersonTraining {
  current: { assignment: Assignment; training: Training }[];
  history: { assignment: Assignment; training: Training }[];
  sessions: InPersonSession[];
}

/** A person's training record: what is current, what is kept as history, and the in-person sessions attended. */
export const personTraining = (state: DemoState, personId: string): PersonTraining => {
  const trainings = new Map(state.trainings.map((t) => [t.id, t]));
  const rows = state.assignments
    .filter((a) => a.personId === personId && trainings.get(a.trainingId)?.status === "published")
    .map((assignment) => ({ assignment, training: trainings.get(assignment.trainingId)! }));
  return {
    current: rows.filter((r) => !r.assignment.superseded).sort((a, b) => a.assignment.dueDate.localeCompare(b.assignment.dueDate)),
    history: rows.filter((r) => r.assignment.superseded).sort((a, b) => b.assignment.assignedAt.localeCompare(a.assignment.assignedAt)),
    sessions: state.inPersonSessions.filter((s) => s.attendeeIds.includes(personId)).sort((a, b) => b.date.localeCompare(a.date)),
  };
};

export interface RosterFilters {
  status: "active" | "terminated" | "all";
  department: string[];
  location: string[];
  manager: string[];
  jobTitle: string[];
  source: "all" | PersonSource;
}

export const NO_ROSTER_FILTERS: RosterFilters = { status: "active", department: [], location: [], manager: [], jobTitle: [], source: "all" };

/** The roster, filtered by status, source, the four grouping fields and a search on name, email, site or job title. */
export const roster = (state: DemoState, filters: RosterFilters, query = ""): Person[] => {
  const q = query.trim().toLowerCase();
  const pass = (list: string[], value: string | null) => list.length === 0 || (value !== null && list.includes(value));
  return state.people
    .filter((p) => filters.status === "all" || p.status === filters.status)
    .filter((p) => filters.source === "all" || p.source === filters.source)
    .filter((p) => pass(filters.department, p.department) && pass(filters.location, p.siteId) && pass(filters.manager, p.managerId) && pass(filters.jobTitle, p.jobTitle))
    .filter((p) => {
      if (!q) return true;
      const site = siteById(state, p.siteId)?.name ?? "";
      return `${fullName(p)} ${p.email} ${site} ${p.jobTitle} ${jobEs(p.jobTitle)} ${p.department}`.toLowerCase().includes(q);
    })
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));
};

/** The people who can be picked as someone's manager. */
export const managerChoices = (state: DemoState): Person[] =>
  state.people.filter((p) => p.status === "active" && p.role !== "employee").sort((a, b) => a.lastName.localeCompare(b.lastName));

export interface GroupSummary {
  value: string;
  people: number;
  /** Published trainings assigned to this group by a rule on this field. */
  trainings: Training[];
}

/** The groups a grouping field makes, with head counts and the trainings a rule on that field assigns them. */
export const groupSummaries = (state: DemoState, field: GroupField): GroupSummary[] =>
  groupValues(state, field)
    .map(({ value, people }) => ({
      value,
      people: people.length,
      trainings: publishedTrainings(state).filter((t) => t.assignTo.some((r) => r.field === field && r.values.includes(value))),
    }))
    .sort((a, b) => b.people - a.people);

// ---- Termination --------------------------------------------------------------------

export const openAssignments = (state: DemoState, personId: string): Assignment[] =>
  state.assignments.filter((a) => a.personId === personId && !a.superseded && a.progress !== "completed");

export const keptRecords = (state: DemoState, personId: string): number =>
  state.assignments.filter((a) => a.personId === personId && a.progress === "completed").length;

/**
 * Deactivate a person and keep their full training history. Open assignments
 * are closed (kept, labelled); the person leaves any notification directory
 * slot, so the Alerts screen shows the gap.
 */
export const terminatePerson = (state: DemoState, personId: string, by: Person | null, source: PersonSource = "manual", now: number = Date.now()): DemoState => {
  const person = state.people.find((p) => p.id === personId);
  if (!person || person.status === "terminated") return state;
  const closed = openAssignments(state, personId).length;
  const kept = keptRecords(state, personId);
  const detail: L10n = {
    en: `Deactivated. ${kept} completed ${kept === 1 ? "record is" : "records are"} kept; ${closed} open ${closed === 1 ? "training was" : "trainings were"} closed.`,
    es: `Desactivado. Se ${kept === 1 ? "conserva 1 registro completado" : `conservan ${kept} registros completados`}; se ${closed === 1 ? "cerró 1 capacitación abierta" : `cerraron ${closed} capacitaciones abiertas`}.`,
  };
  return {
    ...state,
    people: state.people.map((p) => (p.id === personId ? { ...p, status: "terminated", terminatedDate: iso(now) } : p)),
    assignments: state.assignments.map((a) =>
      a.personId === personId && !a.superseded && a.progress !== "completed" ? { ...a, superseded: true, closedReason: "terminated" as const } : a,
    ),
    sites: state.sites.map((s) =>
      s.maintenancePrimaryId === personId || s.maintenanceBackupId === personId
        ? { ...s, maintenancePrimaryId: s.maintenancePrimaryId === personId ? null : s.maintenancePrimaryId, maintenanceBackupId: s.maintenanceBackupId === personId ? null : s.maintenanceBackupId }
        : s,
    ),
    personEvents: [...state.personEvents, event(state, personId, "terminated", source, by?.id ?? null, detail, now)],
  };
};

// ---- Rehire -------------------------------------------------------------------------

/**
 * Rehire: training starts over. Every earlier record is kept as history, the
 * start date becomes today, and everything the person's groups need is
 * assigned again, due inside the onboarding window.
 */
export const rehirePerson = (state: DemoState, personId: string, by: Person | null, source: PersonSource = "manual", now: number = Date.now()): DemoState => {
  const person = state.people.find((p) => p.id === personId);
  if (!person || person.status !== "terminated") return state;
  const rehired: Person = { ...person, status: "active", startDate: iso(now), rehiredDate: iso(now), terminatedDate: undefined };
  const due = now + state.settings.onboardingDays * DAY;
  const trainings = trainingsForPerson(state, rehired);
  const fresh = trainings.map((t, i) => blankAssignment(`a-rh-${now.toString(36)}-${personId}-${i}`, personId, t.id, "onboarding", now, due));
  const kept = state.assignments.filter((a) => a.personId === personId).length;
  const detail: L10n = {
    en: `Rehired. Training starts over: ${fresh.length} ${fresh.length === 1 ? "training" : "trainings"} assigned, due within ${state.settings.onboardingDays} days. Earlier history is kept (${kept} ${kept === 1 ? "record" : "records"}).`,
    es: `Reingreso. La capacitación comienza de nuevo: ${fresh.length} ${fresh.length === 1 ? "capacitación asignada" : "capacitaciones asignadas"}, con vencimiento en ${state.settings.onboardingDays} días. Se conserva el historial anterior (${kept} ${kept === 1 ? "registro" : "registros"}).`,
  };
  return {
    ...state,
    people: state.people.map((p) => (p.id === personId ? rehired : p)),
    assignments: [
      ...state.assignments.map((a) => (a.personId === personId && !a.superseded ? { ...a, superseded: true, closedReason: "rehired" as const } : a)),
      ...fresh,
    ],
    personEvents: [...state.personEvents, event(state, personId, "rehired", source, by?.id ?? null, detail, now)],
  };
};

// ---- Transfer -----------------------------------------------------------------------

export interface GroupFields {
  department: string;
  siteId: string;
  managerId: string | null;
  jobTitle: string;
}

export const groupFieldsOf = (p: Person): GroupFields => ({ department: p.department, siteId: p.siteId, managerId: p.managerId, jobTitle: p.jobTitle });

export const sameGroups = (a: GroupFields, b: GroupFields): boolean =>
  a.department === b.department && a.siteId === b.siteId && a.managerId === b.managerId && a.jobTitle === b.jobTitle;

export interface TransferPreview {
  /** New for the person: assigned, due in `TRANSFER_DUE_DAYS`. */
  picksUp: Training[];
  /** Needed by the new group and already on the person's record (completed or open): nothing changes. */
  carriesOver: Training[];
  /** Open, and not needed by the new group: closed and kept as history. */
  closes: Training[];
  /** Completed, and not needed by the new group: stays on record. */
  keeps: Training[];
}

/** What a move to new group fields would do to a person's training, before it is made. */
export const transferPreview = (state: DemoState, person: Person, next: GroupFields): TransferPreview => {
  const after = new Set(trainingsForPerson(state, next).map((t) => t.id));
  const current = new Map(state.assignments.filter((a) => a.personId === person.id && !a.superseded).map((a) => [a.trainingId, a]));
  const out: TransferPreview = { picksUp: [], carriesOver: [], closes: [], keeps: [] };
  for (const t of publishedTrainings(state)) {
    const have = current.get(t.id);
    if (after.has(t.id)) (have ? out.carriesOver : out.picksUp).push(t);
    else if (have) (have.progress === "completed" ? out.keeps : out.closes).push(t);
  }
  return out;
};

/** Move a person to new group fields: they pick up the new group's trainings (see `transferPreview`). */
export const transferPerson = (state: DemoState, personId: string, next: GroupFields, by: Person | null, source: PersonSource = "manual", now: number = Date.now()): DemoState => {
  const person = state.people.find((p) => p.id === personId);
  if (!person || sameGroups(groupFieldsOf(person), next)) return state;
  const preview = transferPreview(state, person, next);
  const closing = new Set(preview.closes.map((t) => t.id));
  const due = now + TRANSFER_DUE_DAYS * DAY;
  const fresh = preview.picksUp.map((t, i) => blankAssignment(`a-tr-${now.toString(36)}-${personId}-${i}`, personId, t.id, "transfer", now, due));
  const from = placeLabel(state, person);
  const to = placeLabel(state, next);
  const n = fresh.length;
  const detail: L10n = {
    en: `${from.en} → ${to.en}. ${n} new ${n === 1 ? "training" : "trainings"} assigned; ${preview.carriesOver.length} carried over; ${closing.size} closed.`,
    es: `${from.es} → ${to.es}. ${n === 1 ? "1 capacitación nueva asignada" : `${n} capacitaciones nuevas asignadas`}; ${preview.carriesOver.length} se conservan; ${closing.size} se cierran.`,
  };
  const site = siteById(state, next.siteId);
  return {
    ...state,
    people: state.people.map((p) =>
      p.id === personId
        ? {
            ...p,
            ...next,
            activityFunction: ACTIVITY_FUNCTION_BY_DEPARTMENT[next.department] ?? p.activityFunction,
            billingEntity: site ? `${site.division} Division` : p.billingEntity,
          }
        : p,
    ),
    assignments: [
      ...state.assignments.map((a) =>
        a.personId === personId && !a.superseded && a.progress !== "completed" && closing.has(a.trainingId) ? { ...a, superseded: true, closedReason: "transferred" as const } : a,
      ),
      ...fresh,
    ],
    personEvents: [...state.personEvents, event(state, personId, "transferred", source, by?.id ?? null, detail, now)],
  };
};

// ---- Adding a person ------------------------------------------------------------------

export interface NewPersonInput extends GroupFields {
  firstName: string;
  lastName: string;
  email?: string;
  language: Lang;
  /** "yyyy-mm-dd"; today when empty. */
  startDate?: string;
}

/** Add a person (by hand, or from the import file): onboarding assignments for everything their groups need. */
export const addPerson = (
  state: DemoState,
  input: NewPersonInput,
  by: Person | null,
  source: PersonSource = "manual",
  now: number = Date.now(),
  extra: Partial<Person> = {},
): { state: DemoState; id: string } => {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const taken = new Set(state.people.map((p) => p.username));
  let username = `${firstName[0] ?? "x"}${lastName}`.toLowerCase().replace(/[^a-z]/g, "") || "user";
  while (taken.has(username)) username += "2";
  const start = input.startDate ? new Date(`${input.startDate}T12:00:00`).getTime() : now;
  const site = siteById(state, input.siteId);
  const id = `p-new-${now.toString(36)}-${state.people.length}`;
  const person: Person = {
    id,
    firstName,
    lastName,
    // `.example` is reserved and can never be a real address.
    email: input.email?.trim() || `${firstName}.${lastName}`.toLowerCase().replace(/[^a-z.]/g, "") + "@passel.example",
    department: input.department,
    siteId: input.siteId,
    managerId: input.managerId,
    jobTitle: input.jobTitle,
    language: input.language,
    role: "employee",
    sopPublisher: false,
    status: "active",
    source,
    hireDate: iso(start),
    startDate: iso(start),
    username,
    userRole: "Employee",
    activityFunction: ACTIVITY_FUNCTION_BY_DEPARTMENT[input.department] ?? "",
    billingEntity: site ? `${site.division} Division` : "",
    ...extra,
  };
  const due = start + state.settings.onboardingDays * DAY;
  const fresh = trainingsForPerson(state, person).map((t, i) => blankAssignment(`a-on-${now.toString(36)}-${state.people.length}-${i}`, id, t.id, "onboarding", now, due));
  const n = fresh.length;
  const detail: L10n =
    source === "manual"
      ? {
          en: `Added by hand. ${n} onboarding ${n === 1 ? "training" : "trainings"} assigned, due within ${state.settings.onboardingDays} days.`,
          es: `Alta manual. ${n === 1 ? "1 capacitación de incorporación asignada" : `${n} capacitaciones de incorporación asignadas`}, con vencimiento en ${state.settings.onboardingDays} días.`,
        }
      : {
          en: `New hire. ${n} onboarding ${n === 1 ? "training" : "trainings"} assigned, due within ${state.settings.onboardingDays} days.`,
          es: `Nuevo ingreso. ${n === 1 ? "1 capacitación de incorporación asignada" : `${n} capacitaciones de incorporación asignadas`}, con vencimiento en ${state.settings.onboardingDays} días.`,
        };
  const next: DemoState = { ...state, people: [...state.people, person], assignments: [...state.assignments, ...fresh] };
  return { state: { ...next, personEvents: [...next.personEvents, event(next, id, "added", source, by?.id ?? null, detail, now)] }, id };
};

// ---- The weekly import ------------------------------------------------------------------

export const SAMPLE_IMPORT_ID = "imp-sample";

export const lastImport = (state: DemoState): ImportRun | undefined => [...state.importRuns].sort((a, b) => b.date.localeCompare(a.date))[0];

export const sampleImportDone = (state: DemoState): boolean => state.importRuns.some((r) => r.id === SAMPLE_IMPORT_ID);

/** Invented names for the two new hires in the sample file. */
const SAMPLE_HIRES = [
  { firstName: "Leandro", lastName: "Quintanar", site: "Nursery 1", jobTitle: "Animal Caretaker", language: "es" as Lang },
  { firstName: "Tabitha", lastName: "Renshaw", site: "Feed Mill", jobTitle: "Mill Operator", language: "en" as Lang },
];

/**
 * "Run a sample import" (labelled Simulated): one staged weekly file applied
 * through the same functions as a change made by hand. It carries two new
 * hires, one transfer, one termination, one rehire, one language change and
 * the manager that was missing from the last file. No file is read and nothing
 * is sent anywhere; the people it touches are picked from the demo data by
 * rule, so every reset gives the same result.
 */
export const runSampleImport = (state: DemoState, now: number = Date.now()): DemoState => {
  if (sampleImportDone(state)) return state;
  const personas = new Set(["p-employee", "p-manager", "p-admin", "p-sop", "p-director"]);
  const siteNamed = (name: string) => state.sites.find((s) => s.name === name);
  const managerAt = (siteId: string) => state.people.find((p) => p.siteId === siteId && p.role === "manager" && p.status === "active");
  const staffAt = (name: string) => {
    const site = siteNamed(name);
    return site ? state.people.filter((p) => p.siteId === site.id && p.role === "employee" && p.status === "active" && !personas.has(p.id) && p.managerId) : [];
  };
  const touched = new Set<string>();
  const changes: ImportRun["changes"] = [];
  const counts: ImportRun["counts"] = { added: 0, changed: 0, terminated: 0, rehired: 0, transferred: 0 };
  let next = state;
  const lastDetail = (personId: string): L10n => personEvents(next, personId)[0]?.detail ?? { en: "", es: "" };

  // New hires.
  for (const hire of SAMPLE_HIRES) {
    const site = siteNamed(hire.site);
    if (!site || next.people.some((p) => p.firstName === hire.firstName && p.lastName === hire.lastName)) continue;
    const added = addPerson(
      next,
      { firstName: hire.firstName, lastName: hire.lastName, language: hire.language, department: site.siteType === "Feed Mill" ? "Feed Mill" : "Production", siteId: site.id, managerId: managerAt(site.id)?.id ?? null, jobTitle: hire.jobTitle },
      null,
      "paylocity",
      now,
      { addedBySampleImport: true },
    );
    next = added.state;
    counts.added++;
    touched.add(added.id);
    changes.push({ personId: added.id, type: "added", detail: lastDetail(added.id) });
  }

  // A transfer between departments: a finisher caretaker moves to the truck wash.
  const mover = staffAt("Finisher 4")[0];
  const wash = siteNamed("Truck Wash");
  if (mover && wash) {
    next = transferPerson(next, mover.id, { department: "Transportation", siteId: wash.id, managerId: managerAt(wash.id)?.id ?? mover.managerId, jobTitle: "Wash Technician" }, null, "paylocity", now);
    counts.transferred++;
    touched.add(mover.id);
    changes.push({ personId: mover.id, type: "transferred", detail: lastDetail(mover.id) });
  }

  // A termination.
  const leaver = staffAt("Finisher 8").find((p) => !touched.has(p.id));
  if (leaver) {
    next = terminatePerson(next, leaver.id, null, "paylocity", now);
    counts.terminated++;
    touched.add(leaver.id);
    changes.push({ personId: leaver.id, type: "terminated", detail: lastDetail(leaver.id) });
  }

  // A rehire: someone who left more than two weeks ago is back in the file.
  const returning = state.people
    .filter((p) => p.status === "terminated" && p.terminatedDate && now - new Date(p.terminatedDate).getTime() > 14 * DAY)
    .sort((a, b) => (b.terminatedDate ?? "").localeCompare(a.terminatedDate ?? ""))[0];
  if (returning) {
    next = rehirePerson(next, returning.id, null, "paylocity", now);
    counts.rehired++;
    touched.add(returning.id);
    changes.push({ personId: returning.id, type: "rehired", detail: lastDetail(returning.id) });
  }

  // Field changes that move nobody between groups: a language preference, and the manager missing from the last file.
  const speaker = staffAt("Sow Farm 3").find((p) => p.language === "en" && !touched.has(p.id));
  if (speaker) {
    const detail: L10n = { en: "Language preference: English → Spanish. Trainings and alerts now arrive in Spanish.", es: "Idioma de preferencia: inglés → español. Las capacitaciones y las alertas ahora llegan en español." };
    next = {
      ...next,
      people: next.people.map((p) => (p.id === speaker.id ? { ...p, language: "es" } : p)),
      personEvents: [...next.personEvents, event(next, speaker.id, "changed", "paylocity", null, detail, now)],
    };
    counts.changed++;
    changes.push({ personId: speaker.id, type: "changed", detail });
  }
  const orphan = next.people.find((p) => p.status === "active" && p.managerId === null && p.role === "employee" && !touched.has(p.id));
  const orphanManager = orphan && managerAt(orphan.siteId);
  if (orphan && orphanManager) {
    const detail: L10n = {
      en: `Manager now in the file: ${fullName(orphanManager)}. Manager notices can be sent.`,
      es: `El archivo ya indica un gerente: ${fullName(orphanManager)}. Ya se pueden enviar los avisos al gerente.`,
    };
    next = {
      ...next,
      people: next.people.map((p) => (p.id === orphan.id ? { ...p, managerId: orphanManager.id } : p)),
      personEvents: [...next.personEvents, event(next, orphan.id, "changed", "paylocity", null, detail, now)],
    };
    counts.changed++;
    changes.push({ personId: orphan.id, type: "changed", detail });
  }

  const run: ImportRun = { id: SAMPLE_IMPORT_ID, date: iso(now), counts, changes, warnings: [], sample: true };
  return { ...next, importRuns: [run, ...next.importRuns] };
};
