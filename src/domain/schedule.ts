import type { Assignment, DemoState, GroupField, IsoDate, Person, Training } from "./types";
import { matchesAnyRule, membersOf } from "./groups";
import { ACTIVITY_FUNCTIONS, ACTIVITY_FUNCTION_BY_DEPARTMENT } from "./options";
import { assignmentStatus, assignmentsFor } from "./selectors";

/**
 * The training schedule (spec 4.3, request items 7 to 10): who a training is
 * assigned to, the onboarding window, the certification expiration period, and
 * "auto spread out": after onboarding, due dates are staggered by category so
 * a person gets a steady cadence.
 *
 * Pure functions behind `/schedule`. The calendar is a plan computed from the
 * records, never stored: open assignments keep their own due date unless two
 * trainings of one category land in the same period, and renewals are
 * projected from each certification's end date. `applySpread()` writes the
 * plan's dates back to the open assignments, so My training and the dashboard
 * show the same dates as the calendar.
 *
 * The cadence (one per category per month, or per quarter) is a setting and a
 * question for Passel (plan Question 12).
 */

const DAY = 86_400_000;

export type Cadence = "month" | "quarter";
export const HORIZON_MONTHS = 12;
export const ONBOARDING_OPTIONS = [30, 60, 90, 120] as const;

/** Months counted from year 0, in local time. */
const absMonth = (date: number | string | Date): number => {
  const d = new Date(date);
  return d.getFullYear() * 12 + d.getMonth();
};

/** The period a month belongs to: the month itself, or its calendar quarter. */
export const periodOf = (month: number, cadence: Cadence): number => (cadence === "month" ? month : Math.floor(month / 3));

/** Noon on the last day of a month (noon keeps the date the same in every time zone the demo is shown in). */
const endOfMonth = (month: number): IsoDate => new Date(Math.floor(month / 12), (month % 12) + 1, 0, 12, 0, 0).toISOString();

/** The first day of a month, for labels. */
export const monthStart = (month: number): Date => new Date(Math.floor(month / 12), month % 12, 1, 12, 0, 0);

const firstMonthOf = (period: number, cadence: Cadence) => (cadence === "month" ? period : period * 3);
const lastMonthOf = (period: number, cadence: Cadence) => (cadence === "month" ? period : period * 3 + 2);

// ---- Onboarding ---------------------------------------------------------------------

export const onboardingEnds = (state: DemoState, person: Person): number =>
  new Date(person.startDate).getTime() + state.settings.onboardingDays * DAY;

/** True while a person is inside the onboarding window (the spread does not apply yet). */
export const inOnboarding = (state: DemoState, person: Person, now: number = Date.now()): boolean =>
  person.status === "active" && now < onboardingEnds(state, person);

export interface OnboardingRow {
  person: Person;
  /** Day of the window the person is on (1 on the start date). */
  day: number;
  dueBy: IsoDate;
  assigned: number;
  completed: number;
}

/** Everyone inside the onboarding window, newest first. */
export const onboardingPeople = (state: DemoState, now: number = Date.now()): OnboardingRow[] =>
  state.people
    .filter((p) => inOnboarding(state, p, now))
    .map((person) => {
      const mine = assignmentsFor(state, person.id);
      return {
        person,
        day: Math.max(1, Math.floor((now - new Date(person.startDate).getTime()) / DAY) + 1),
        dueBy: new Date(onboardingEnds(state, person)).toISOString(),
        assigned: mine.length,
        completed: mine.filter((a) => a.progress === "completed").length,
      };
    })
    .sort((a, b) => b.person.startDate.localeCompare(a.person.startDate));

/**
 * Change the onboarding window. Open onboarding assignments of the people
 * still inside the window (old or new) move to the new deadline.
 */
export const setOnboardingDays = (state: DemoState, days: number, now: number = Date.now()): DemoState => {
  const longest = Math.max(days, state.settings.onboardingDays);
  const starts = new Map(
    state.people
      .filter((p) => p.status === "active" && now < new Date(p.startDate).getTime() + longest * DAY)
      .map((p) => [p.id, new Date(p.startDate).getTime()]),
  );
  return {
    ...state,
    settings: { ...state.settings, onboardingDays: days },
    assignments: state.assignments.map((a) => {
      const start = starts.get(a.personId);
      return start !== undefined && !a.superseded && a.reason === "onboarding" && a.progress !== "completed"
        ? { ...a, dueDate: new Date(start + days * DAY).toISOString() }
        : a;
    }),
  };
};

// ---- Per-training rules -----------------------------------------------------------------

export const publishedTrainings = (state: DemoState): Training[] => state.trainings.filter((t) => t.status === "published");

/** The published trainings a person's groups bring them. */
export const trainingsForPerson = (state: DemoState, person: Pick<Person, "department" | "siteId" | "managerId" | "jobTitle">): Training[] =>
  publishedTrainings(state).filter((t) => matchesAnyRule(person, t.assignTo));

export interface ScheduleRule {
  training: Training;
  people: number;
  open: number;
  completed: number;
}

/** One row per published training: who it reaches and where its assignments stand. */
export const scheduleRules = (state: DemoState): ScheduleRule[] => {
  const active = new Set(state.people.filter((p) => p.status === "active").map((p) => p.id));
  return publishedTrainings(state).map((training) => {
    const rows = state.assignments.filter((a) => a.trainingId === training.id && !a.superseded && active.has(a.personId));
    const completed = rows.filter((a) => a.progress === "completed").length;
    return { training, people: membersOf(state.people, training.assignTo).length, open: rows.length - completed, completed };
  });
};

/**
 * Change a training's certification period. It applies from the next
 * completion: certifications already earned keep their end date (a choice of
 * the prototype; see the plan's open decisions).
 */
export const setExpirationDays = (state: DemoState, trainingId: string, days: number): DemoState => ({
  ...state,
  trainings: state.trainings.map((t) => (t.id === trainingId ? { ...t, expirationDays: days } : t)),
});

// ---- The plan (auto-spread) ----------------------------------------------------------------

export type PlanKind = "assigned" | "renewal" | "onboarding";

export interface PlanItem {
  key: string;
  training: Training;
  kind: PlanKind;
  /** The open assignment behind the item; a projected renewal has none. */
  assignmentId?: string;
  /** Where the record puts it: the stored due date, or the end of the certification. */
  naturalDate: IsoDate;
  /** Where the plan puts it. */
  date: IsoDate;
  /** Month index (see `planMonths`). */
  month: number;
  moved: boolean;
  /** Kept in place when dates collide: the publisher chose the date, or the person has already started. */
  pinned: boolean;
  /** True when no free period was left and the item shares one with the same category. */
  crowded: boolean;
}

export interface PersonPlan {
  person: Person;
  onboarding: boolean;
  onboardingDue: IsoDate | null;
  /** Open and past due: shown beside the calendar, never rescheduled. */
  pastDue: { assignment: Assignment; training: Training }[];
  items: PlanItem[];
  /** Items whose date falls after the calendar's last month. */
  beyond: number;
}

/** The calendar's months as absolute month numbers: this month and the eleven after it. */
export const planMonths = (now: number = Date.now()): number[] => {
  const first = absMonth(now);
  return Array.from({ length: HORIZON_MONTHS }, (_, i) => first + i);
};

interface Candidate {
  training: Training;
  kind: PlanKind;
  assignmentId?: string;
  natural: number;
  pinned: boolean;
  /** Renewals repeat on the training's own cycle. */
  chain: number;
}

/**
 * One person's plan for the next twelve months at a cadence.
 *
 *  - Past due assignments are listed apart.
 *  - Inside the onboarding window everything keeps its onboarding deadline;
 *    the spread starts afterwards (request: "after onboarding, due dates are
 *    staggered").
 *  - Otherwise no two trainings of one category share a period. Dates the
 *    publisher set, and trainings already started, keep their place first; an
 *    open assignment that collides moves to the next free period; a renewal
 *    that collides moves to an earlier one, so a certification is renewed
 *    before it ends rather than after.
 */
export const personPlan = (state: DemoState, person: Person, cadence: Cadence = state.settings.spreadCadence, now: number = Date.now()): PersonPlan => {
  const first = absMonth(now);
  const last = first + HORIZON_MONTHS - 1;
  const firstPeriod = periodOf(first, cadence);
  const lastPeriod = periodOf(last, cadence);
  const onboarding = inOnboarding(state, person, now);
  const trainings = new Map(publishedTrainings(state).map((t) => [t.id, t]));

  const pastDue: PersonPlan["pastDue"] = [];
  const queue: Candidate[] = [];
  for (const a of assignmentsFor(state, person.id)) {
    const training = trainings.get(a.trainingId);
    if (!training) continue;
    if (a.progress === "completed") {
      if (a.certifiedUntil) queue.push({ training, kind: "renewal", natural: new Date(a.certifiedUntil).getTime(), pinned: false, chain: 0 });
    } else if (assignmentStatus(a, now) === "pastDue") {
      pastDue.push({ assignment: a, training });
    } else {
      queue.push({
        training,
        kind: onboarding ? "onboarding" : "assigned",
        assignmentId: a.id,
        natural: new Date(a.dueDate).getTime(),
        pinned: a.reason === "manual" || a.progress === "inProgress" || a.attempts.length > 0,
        chain: 0,
      });
    }
  }
  pastDue.sort((a, b) => a.assignment.dueDate.localeCompare(b.assignment.dueDate));

  const rank = (c: Candidate) => (c.kind === "onboarding" ? 0 : c.kind === "assigned" ? (c.pinned ? 1 : 2) : 3);
  const used = new Map<string, Set<number>>();
  const taken = (category: string, period: number) => used.get(category)?.has(period) ?? false;
  const take = (category: string, period: number) => {
    if (!used.has(category)) used.set(category, new Set());
    used.get(category)!.add(period);
  };

  const items: PlanItem[] = [];
  let beyond = 0;
  while (queue.length) {
    queue.sort((a, b) => rank(a) - rank(b) || a.natural - b.natural || a.training.id.localeCompare(b.training.id));
    const c = queue.shift()!;
    const naturalMonth = Math.max(first, absMonth(c.natural));
    if (naturalMonth > last) {
      beyond++;
      continue;
    }
    const category = c.training.category;
    const home = periodOf(naturalMonth, cadence);
    let period = home;
    let crowded = false;
    if (c.kind !== "onboarding") {
      if (taken(category, home)) {
        const later: number[] = [];
        const earlier: number[] = [];
        for (let p = home + 1; p <= lastPeriod; p++) later.push(p);
        for (let p = home - 1; p >= firstPeriod; p--) earlier.push(p);
        const free = (c.kind === "renewal" ? [...earlier, ...later] : [...later, ...earlier]).find((p) => !taken(category, p));
        if (free === undefined) crowded = true;
        else period = free;
      }
      take(category, period);
    }
    const moved = period !== home;
    // A moved date sits at a month end: the first month of a later period, the last month of an earlier one.
    const month = !moved ? naturalMonth : period > home ? Math.max(first, firstMonthOf(period, cadence)) : Math.min(last, lastMonthOf(period, cadence));
    const date = moved ? endOfMonth(month) : new Date(Math.max(c.natural, now)).toISOString();
    items.push({
      key: `${c.assignmentId ?? `r-${c.training.id}`}-${c.chain}`,
      training: c.training,
      kind: c.kind,
      assignmentId: c.assignmentId,
      naturalDate: new Date(c.natural).toISOString(),
      date,
      month,
      moved,
      pinned: c.pinned,
      crowded,
    });
    if (c.kind === "renewal") {
      // The next cycle starts from the date this one is renewed on.
      queue.push({ ...c, natural: new Date(date).getTime() + c.training.expirationDays * DAY, chain: c.chain + 1 });
    }
  }
  items.sort((a, b) => a.date.localeCompare(b.date) || a.training.id.localeCompare(b.training.id));

  return {
    person,
    onboarding,
    onboardingDue: onboarding ? new Date(onboardingEnds(state, person)).toISOString() : null,
    pastDue,
    items,
    beyond,
  };
};

/** The most trainings of one category that share a period in a plan (1 when the spread holds). Onboarding items are left out. */
export const busiestCategoryPeriod = (plan: PersonPlan, cadence: Cadence): number => {
  const counts = new Map<string, number>();
  for (const item of plan.items) {
    if (item.kind === "onboarding") continue;
    const key = `${item.training.category}|${periodOf(item.month, cadence)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Math.max(0, ...counts.values());
};

export interface SpreadMove {
  assignmentId: string;
  personId: string;
  trainingId: string;
  from: IsoDate;
  to: IsoDate;
}

/** The open due dates that differ from the plan at a cadence, for everyone active. */
export const spreadMoves = (state: DemoState, cadence: Cadence = state.settings.spreadCadence, now: number = Date.now()): SpreadMove[] => {
  const moves: SpreadMove[] = [];
  for (const person of state.people) {
    if (person.status !== "active") continue;
    for (const item of personPlan(state, person, cadence, now).items) {
      if (item.kind === "assigned" && item.moved && item.assignmentId) {
        moves.push({ assignmentId: item.assignmentId, personId: person.id, trainingId: item.training.id, from: item.naturalDate, to: item.date });
      }
    }
  }
  return moves;
};

/** Write the plan's dates to the open assignments and keep the cadence as the setting. */
export const applySpread = (state: DemoState, cadence: Cadence = state.settings.spreadCadence, now: number = Date.now()): DemoState => {
  const to = new Map(spreadMoves(state, cadence, now).map((m) => [m.assignmentId, m.to]));
  return {
    ...state,
    settings: { ...state.settings, spreadCadence: cadence },
    assignments: to.size ? state.assignments.map((a) => (to.has(a.id) ? { ...a, dueDate: to.get(a.id)! } : a)) : state.assignments,
  };
};

// ---- A group's calendar ------------------------------------------------------------------

export interface GroupPlanRow {
  training: Training;
  /** People with this training in each of the calendar's months. */
  byMonth: number[];
  total: number;
}

export interface GroupPlan {
  people: number;
  onboarding: number;
  pastDue: number;
  rows: GroupPlanRow[];
  /** The fullest month for any one training, for the shading. */
  max: number;
  /** People whose plan still has two trainings of one category in a period. */
  crowdedPeople: number;
}

/** The same plan added up over a set of people: how many are due what, month by month. */
export const groupPlan = (state: DemoState, people: Person[], cadence: Cadence = state.settings.spreadCadence, now: number = Date.now()): GroupPlan => {
  const months = planMonths(now);
  const first = months[0];
  const rows = new Map<string, GroupPlanRow>();
  let onboarding = 0;
  let pastDue = 0;
  let crowdedPeople = 0;
  for (const person of people) {
    if (person.status !== "active") continue;
    const plan = personPlan(state, person, cadence, now);
    if (plan.onboarding) onboarding++;
    pastDue += plan.pastDue.length;
    if (busiestCategoryPeriod(plan, cadence) > 1) crowdedPeople++;
    for (const item of plan.items) {
      let row = rows.get(item.training.id);
      if (!row) {
        row = { training: item.training, byMonth: months.map(() => 0), total: 0 };
        rows.set(item.training.id, row);
      }
      row.byMonth[item.month - first]++;
      row.total++;
    }
  }
  const list = [...rows.values()].sort((a, b) => a.training.category.localeCompare(b.training.category) || a.training.title.en.localeCompare(b.training.title.en));
  return {
    people: people.filter((p) => p.status === "active").length,
    onboarding,
    pastDue,
    rows: list,
    max: Math.max(0, ...list.flatMap((r) => r.byMonth)),
    crowdedPeople,
  };
};

/** The values a grouping field takes among active people, with head counts (site ids for location, person ids for manager). */
export const groupValues = (state: DemoState, field: GroupField): { value: string; people: Person[] }[] => {
  const byValue = new Map<string, Person[]>();
  for (const p of state.people) {
    if (p.status !== "active") continue;
    const value = field === "department" ? p.department : field === "location" ? p.siteId : field === "manager" ? p.managerId : p.jobTitle;
    if (!value) continue;
    if (!byValue.has(value)) byValue.set(value, []);
    byValue.get(value)!.push(p);
  }
  return [...byValue.entries()].map(([value, people]) => ({ value, people }));
};

// ---- Today's reading: Testing and Protocol/Training Schedules -----------------------------------

/** Real: the Date Types exactly as today's Schedules page shows them. */
export const TODAY_DATE_TYPES = ["UserCreateDate", "UserStartDate", "ActivityFunctionAssignmentDate", "ActivityFunctionAssignmentDateRecurring", "TargetDateRecurring"] as const;

export interface TodaySchedule {
  id: number;
  name: string;
  dateType: (typeof TODAY_DATE_TYPES)[number];
  activityFunction: string;
  days: number;
  daysPastDue: number;
  trainings: Training[];
}

/**
 * How today's application would have to hold the same rules: one schedule per
 * Activity Function for new hires (`UserStartDate`, 90 days), and one more per
 * Activity Function for each renewal cycle among its trainings. The records
 * are worked out from the demo data (names and ids invented), so the list
 * grows as trainings are published.
 */
export const todaySchedules = (state: DemoState): TodaySchedule[] => {
  const out: TodaySchedule[] = [];
  let id = 101;
  for (const af of ACTIVITY_FUNCTIONS) {
    const departments = Object.entries(ACTIVITY_FUNCTION_BY_DEPARTMENT).filter(([, v]) => v === af).map(([k]) => k);
    const trainings = publishedTrainings(state).filter((t) => t.assignTo.some((r) => r.field === "department" && r.values.some((v) => departments.includes(v))));
    if (trainings.length === 0) continue;
    out.push({ id: id++, name: `${af} - New Hire`, dateType: "UserStartDate", activityFunction: af, days: state.settings.onboardingDays, daysPastDue: 30, trainings });
    for (const cycle of [...new Set(trainings.map((t) => t.expirationDays))].sort((a, b) => a - b)) {
      out.push({
        id: id++,
        name: `${af} - Every ${cycle} Days`,
        dateType: "ActivityFunctionAssignmentDateRecurring",
        activityFunction: af,
        days: cycle,
        daysPastDue: 30,
        trainings: trainings.filter((t) => t.expirationDays === cycle),
      });
    }
  }
  return out;
};
