import type { Alert, DemoState, GroupRule, Person, SignOff, Sop, SopVersion } from "./types";
import { matchesAnyRule, membersOf } from "./groups";
import { allReports, currentVersion } from "./selectors";
import { signCurrentVersion } from "./training";

/**
 * SOPs and sign-off (spec 4.5, request items 15 and 16). Pure functions over
 * the shared records; both views read through them.
 *
 *  - A document keeps every version. The newest is the current one.
 *  - A sign-off names the version it was given for, so publishing version 3
 *    asks everyone again while their version 2 sign-off stays on record.
 *  - "Sign-off tasks" are not stored: a person has one when they are in the
 *    document's audience and have not signed its current version
 *    (`sopsToSign` in selectors.ts, which Activity Alerts on the Today side
 *    also reads). Publishing stores one alert per person for the notification.
 *  - Only a designated SOP publisher can publish (plan Question 17).
 */

const iso = (ms: number) => new Date(ms).toISOString();
const byLastName = (a: Person, b: Person) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName);

export type SopFileType = SopVersion["fileType"];
export const SOP_FILE_TYPES: SopFileType[] = ["docx", "pptx", "pdf"];
export const SOP_KINDS: Sop["kind"][] = ["SOP", "SDS"];

export const sopById = (state: DemoState, id: string | null | undefined): Sop | undefined =>
  id ? state.sops.find((s) => s.id === id) : undefined;

/** Publishing is limited to designated SOP publishers; a role alone (manager, admin) is not enough. */
export const canPublishSops = (person: Person): boolean => person.sopPublisher && person.status === "active";

export const sopPublishers = (state: DemoState): Person[] => state.people.filter(canPublishSops).sort(byLastName);

/** The active people asked to sign a document. Empty = reference only. */
export const sopAudience = (state: DemoState, sop: Sop): Person[] => membersOf(state.people, sop.audience).sort(byLastName);

export const signOffOf = (state: DemoState, sopId: string, personId: string, version: number): SignOff | undefined =>
  state.signOffs.find((s) => s.sopId === sopId && s.personId === personId && s.version === version);

export type SopStanding = "toSign" | "signed" | "reference";

/** Where one person stands on a document's current version. */
export const sopStanding = (state: DemoState, sop: Sop, person: Person): SopStanding => {
  if (person.status !== "active" || !matchesAnyRule(person, sop.audience)) return "reference";
  return signOffOf(state, sop.id, person.id, currentVersion(sop).number) ? "signed" : "toSign";
};

/** One line per version, newest first, with this person's sign-off on it if there is one. */
export const mySignOffs = (state: DemoState, sop: Sop, personId: string): { version: SopVersion; signOff?: SignOff }[] =>
  [...sop.versions].reverse().map((version) => ({ version, signOff: signOffOf(state, sop.id, personId, version.number) }));

// ---- Who signed which version -------------------------------------------------

/** Managers, admins and SOP publishers see sign-offs; an employee sees only their own. */
export const canSeeSignOffs = (viewer: Person): boolean => viewer.role !== "employee" || viewer.sopPublisher;

/** Admins and SOP publishers see everyone; a manager sees direct and indirect reports. */
const inScope = (state: DemoState, viewer: Person): ((personId: string) => boolean) => {
  if (viewer.role === "admin" || viewer.sopPublisher) return () => true;
  if (viewer.role === "manager") {
    const ids = new Set(allReports(state, viewer.id).map((p) => p.id));
    return (id) => ids.has(id);
  }
  return () => false;
};

export interface SignOffRow {
  person: Person;
  signOff?: SignOff;
}

export interface VersionSignOffs {
  version: SopVersion;
  isCurrent: boolean;
  /**
   * Current version: everyone asked (the audience, within the viewer's scope),
   * signed or not. Earlier version: the people who signed it. Who had been
   * asked at the time is not kept, so an earlier version has no "outstanding".
   */
  rows: SignOffRow[];
  signed: number;
  outstanding: number;
}

export const versionSignOffs = (state: DemoState, sop: Sop, versionNumber: number, viewer: Person): VersionSignOffs | null => {
  const version = sop.versions.find((v) => v.number === versionNumber);
  if (!version) return null;
  const allowed = inScope(state, viewer);
  const isCurrent = version.number === currentVersion(sop).number;
  let rows: SignOffRow[];
  if (isCurrent) {
    rows = sopAudience(state, sop)
      .filter((p) => allowed(p.id))
      .map((person) => ({ person, signOff: signOffOf(state, sop.id, person.id, version.number) }));
  } else {
    rows = state.signOffs
      .filter((s) => s.sopId === sop.id && s.version === version.number && allowed(s.personId))
      .map((signOff) => ({ person: state.people.find((p) => p.id === signOff.personId), signOff }))
      .filter((r): r is { person: Person; signOff: SignOff } => Boolean(r.person))
      .sort((a, b) => byLastName(a.person, b.person));
  }
  const signed = rows.filter((r) => r.signOff).length;
  return { version, isCurrent, rows, signed, outstanding: rows.length - signed };
};

/** Asked and signed for the current version, within the viewer's scope (the library's progress column). */
export const sopProgress = (state: DemoState, sop: Sop, viewer: Person): { asked: number; signed: number } => {
  const current = versionSignOffs(state, sop, currentVersion(sop).number, viewer);
  return { asked: current?.rows.length ?? 0, signed: current?.signed ?? 0 };
};

/** How many people signed each version, whoever is looking (the version history). */
export const signedCount = (state: DemoState, sopId: string, version: number): number =>
  state.signOffs.filter((s) => s.sopId === sopId && s.version === version).length;

// ---- Signing ------------------------------------------------------------------

/** Sign the current version and mark the sign-off notification as dealt with. */
export const signSop = (state: DemoState, sopId: string, personId: string, now: number = Date.now()): DemoState => {
  const next = signCurrentVersion(state, sopId, personId, now);
  if (next === state) return state;
  return {
    ...next,
    alerts: next.alerts.map((a) => (a.kind === "sopSignOff" && a.sopId === sopId && a.recipientId === personId && !a.acknowledgedAt ? { ...a, acknowledgedAt: iso(now) } : a)),
  };
};

/** Undo for the sign-off toast: takes that one sign-off back out. */
export const withdrawSignOff = (state: DemoState, sopId: string, personId: string, version: number): DemoState => ({
  ...state,
  signOffs: state.signOffs.filter((s) => !(s.sopId === sopId && s.personId === personId && s.version === version)),
});

// ---- Publishing ---------------------------------------------------------------

export interface PublishSopInput {
  /** The document being updated, or null for a new document. */
  sopId: string | null;
  /** New document only. */
  title?: string;
  kind?: Sop["kind"];
  category?: string;
  fileType: SopFileType;
  /** What changed, as the publisher typed it. */
  changeSummary: string;
  /** Who must sign. Empty = reference only. */
  audience: GroupRule[];
}

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "document";

export const sopFileName = (title: string, version: number, fileType: SopFileType): string => `${slug(title)}-v${version}.${fileType}`;

/** The people a publish with these rules would ask to sign. */
export const sopPeopleAffected = (state: DemoState, audience: GroupRule[]): Person[] => membersOf(state.people, audience);

const alertId = (sopId: string, version: number, personId: string) => `al-sop-${sopId}-v${version}-${personId}`;

/**
 * Publish a new version (or a new document at version 1). Everyone in the
 * audience then has a sign-off task for it, and one alert each is stored for
 * the notification. Earlier sign-offs are untouched.
 */
export const publishSop = (
  state: DemoState,
  input: PublishSopInput,
  publisher: Person,
  now: number = Date.now(),
): { state: DemoState; sopId: string; version: number; asked: number } | null => {
  if (!canPublishSops(publisher)) return null;
  const summary = input.changeSummary.trim();
  const existing = sopById(state, input.sopId);
  const title = existing?.title ?? input.title?.trim() ?? "";
  if (!summary || !title) return null;
  const number = existing ? currentVersion(existing).number + 1 : 1;
  const version: SopVersion = {
    number,
    publishedAt: iso(now),
    publisherId: publisher.id,
    fileType: input.fileType,
    fileName: sopFileName(title, number, input.fileType),
    changeSummary: { en: summary, es: summary },
  };
  const sop: Sop = existing
    ? { ...existing, audience: input.audience, versions: [...existing.versions, version] }
    : { id: `sop-${slug(title)}-${now.toString(36)}`, title, kind: input.kind ?? "SOP", category: input.category ?? "Safety", audience: input.audience, versions: [version] };
  const people = membersOf(state.people, sop.audience);
  const alerts: Alert[] = people.map((p) => ({
    id: alertId(sop.id, number, p.id),
    kind: "sopSignOff",
    recipientId: p.id,
    channels: ["email", "text", "push"],
    createdAt: iso(now),
    acknowledgedAt: null,
    sopId: sop.id,
  }));
  return {
    state: {
      ...state,
      sops: existing ? state.sops.map((s) => (s.id === sop.id ? sop : s)) : [sop, ...state.sops],
      alerts: [...state.alerts, ...alerts],
    },
    sopId: sop.id,
    version: number,
    asked: people.length,
  };
};

/**
 * Undo for the publish toast: takes the version just published back out, with
 * its alerts and any sign-off already given for it. `audienceBefore` restores
 * who was asked. A document published new (version 1) is removed.
 */
export const undoPublishSop = (state: DemoState, sopId: string, version: number, audienceBefore: GroupRule[] | null): DemoState => {
  const sop = sopById(state, sopId);
  if (!sop || currentVersion(sop).number !== version) return state;
  const prefix = `al-sop-${sopId}-v${version}-`;
  return {
    ...state,
    sops: version === 1 ? state.sops.filter((s) => s.id !== sopId) : state.sops.map((s) => (s.id === sopId ? { ...s, audience: audienceBefore ?? s.audience, versions: s.versions.slice(0, -1) } : s)),
    signOffs: state.signOffs.filter((s) => !(s.sopId === sopId && s.version === version)),
    alerts: state.alerts.filter((a) => !a.id.startsWith(prefix)),
  };
};

// ---- Today ----------------------------------------------------------------------

/**
 * The reading log as the current application keeps it: one line per read,
 * newest first, with no document version on it. A manager, admin or publisher
 * sees everyone's lines (a manager, their reports'); an employee their own.
 */
export const readingHistory = (state: DemoState, sopId: string, viewer: Person): { person: Person; readAt: string }[] => {
  const allowed = canSeeSignOffs(viewer) ? inScope(state, viewer) : (id: string) => id === viewer.id;
  return state.signOffs
    .filter((s) => s.sopId === sopId && allowed(s.personId))
    .map((s) => ({ person: state.people.find((p) => p.id === s.personId), readAt: s.signedAt }))
    .filter((r): r is { person: Person; readAt: string } => Boolean(r.person))
    .sort((a, b) => b.readAt.localeCompare(a.readAt));
};
