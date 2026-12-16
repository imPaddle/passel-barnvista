import type { Assignment, DemoState, Person, RewardLevel, RewardSettings } from "./types";

/**
 * Rewards (Chat J). Points are worked out from the completion records, never
 * stored: so many per training completed in the calendar year, plus a bonus
 * for passing the end test at the first attempt and one for finishing early.
 * A change to the setup therefore applies to everyone at once. Points start
 * again on January 1. What a reward level pays out is an HR and payroll
 * decision, labelled "Needs a decision" on screen.
 */

const DAY = 86_400_000;

export interface PointsBreakdown {
  completed: number;
  firstTime: number;
  early: number;
  points: number;
}

const inYear = (date: string | null, year: number): boolean => Boolean(date) && new Date(date!).getFullYear() === year;

/** A person's points for the calendar year of `now`. History rows count: the training was completed. */
export const pointsFor = (state: DemoState, personId: string, now: number = Date.now()): PointsBreakdown => {
  const year = new Date(now).getFullYear();
  const r = state.settings.rewards;
  const done = state.assignments.filter((a: Assignment) => a.personId === personId && a.progress === "completed" && inYear(a.completedAt, year));
  const firstTime = done.filter((a) => a.attempts.length > 0 && a.attempts[0].passed).length;
  const early = done.filter((a) => new Date(a.dueDate).getTime() - new Date(a.completedAt!).getTime() >= r.earlyDays * DAY).length;
  return { completed: done.length, firstTime, early, points: done.length * r.pointsPerTraining + firstTime * r.firstTimeBonus + early * r.earlyBonus };
};

/** Levels in the order they are reached. */
export const rewardLevels = (settings: RewardSettings): RewardLevel[] => [...settings.levels].sort((a, b) => a.points - b.points);

export interface RewardStanding extends PointsBreakdown {
  earned: RewardLevel[];
  next: RewardLevel | null;
  /** Points still needed for the next level, and how far along the way from the last one (0 to 100). */
  toNext: number;
  progress: number;
}

export const rewardStanding = (state: DemoState, personId: string, now: number = Date.now()): RewardStanding => {
  const breakdown = pointsFor(state, personId, now);
  const levels = rewardLevels(state.settings.rewards);
  const earned = levels.filter((l) => breakdown.points >= l.points);
  const next = levels.find((l) => breakdown.points < l.points) ?? null;
  const from = earned.length ? earned[earned.length - 1].points : 0;
  return {
    ...breakdown,
    earned,
    next,
    toNext: next ? next.points - breakdown.points : 0,
    progress: next ? Math.round(((breakdown.points - from) / Math.max(1, next.points - from)) * 100) : 100,
  };
};

/** Points for a set of people, the most first. */
export const teamPoints = (state: DemoState, people: Person[], now: number = Date.now()): { person: Person; standing: RewardStanding }[] =>
  people
    .filter((p) => p.status === "active")
    .map((person) => ({ person, standing: rewardStanding(state, person.id, now) }))
    .sort((a, b) => b.standing.points - a.standing.points || a.person.lastName.localeCompare(b.person.lastName));

const withRewards = (state: DemoState, fn: (r: RewardSettings) => RewardSettings): DemoState => ({ ...state, settings: { ...state.settings, rewards: fn(state.settings.rewards) } });

const whole = (n: number, max = 9999) => Math.max(0, Math.min(max, Math.round(Number.isFinite(n) ? n : 0)));

export const setRewardPoints = (state: DemoState, field: "pointsPerTraining" | "firstTimeBonus" | "earlyBonus", value: number): DemoState =>
  withRewards(state, (r) => ({ ...r, [field]: whole(value, 999) }));

/** A level typed by an admin carries the same name in both languages, as typed. */
export const setRewardLevel = (state: DemoState, id: string, patch: { name?: string; points?: number }): DemoState =>
  withRewards(state, (r) => ({
    ...r,
    levels: r.levels.map((l) => (l.id === id ? { ...l, ...(patch.name !== undefined ? { name: { en: patch.name, es: patch.name } } : {}), ...(patch.points !== undefined ? { points: whole(patch.points) } : {}) } : l)),
  }));

export const addRewardLevel = (state: DemoState, now: number = Date.now()): DemoState =>
  withRewards(state, (r) => ({ ...r, levels: [...r.levels, { id: `rw-${now.toString(36)}`, name: { en: "", es: "" }, points: Math.max(0, ...r.levels.map((l) => l.points)) + 50 }] }));

export const removeRewardLevel = (state: DemoState, id: string): DemoState => withRewards(state, (r) => ({ ...r, levels: r.levels.filter((l) => l.id !== id) }));
