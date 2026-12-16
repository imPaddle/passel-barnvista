/**
 * Domain types for the BarnVista prototype (plan/build-spec.md, section 3).
 * Both views (Today and Modernized) read the same records. Everything here is
 * plain serializable data so the whole state can be saved to localStorage.
 *
 * Fiction rule: labels and vocabulary are real; every person, site, record,
 * date and number is invented (see CLAUDE.md).
 */

export type Lang = "en" | "es";
/** Text held in both languages. */
export type L10n = Record<Lang, string>;
/** An ISO date-time string. */
export type IsoDate = string;

// ---------------------------------------------------------------------------
// Sites
// ---------------------------------------------------------------------------

/** Today-side detail: the Site Dashboard groups work orders by Location/Area. */
export interface SiteLocation {
  name: string;
  areas: { name: string; auditsDueToday: number; auditsPastDue: number }[];
}

/** Today-side detail: "Current Site Readings", grouped by asset type. */
export interface SiteAssetReading {
  assetType: string;
  asset: string;
  reading: string;
  readAt: IsoDate;
}

export interface Site {
  id: string;
  name: string;
  division: string;
  siteType: string;
  /** Notification directory (new in Modernized; today's Site has neither). */
  maintenancePrimaryId: string | null;
  maintenanceBackupId: string | null;
  locations: SiteLocation[];
  readings: SiteAssetReading[];
}

// ---------------------------------------------------------------------------
// People and groups
// ---------------------------------------------------------------------------

export type Role = "employee" | "manager" | "admin";
export type PersonStatus = "active" | "terminated";
export type PersonSource = "paylocity" | "manual";

export interface Person {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  /** The four grouping fields from the request: Department, Location, Manager, Job Title. */
  department: string;
  siteId: string;
  managerId: string | null;
  jobTitle: string;
  language: Lang;
  role: Role;
  sopPublisher: boolean;
  status: PersonStatus;
  source: PersonSource;
  hireDate: IsoDate;
  startDate: IsoDate;
  terminatedDate?: IsoDate;
  /** Set when the person was rehired; training history before this is kept and labelled. */
  rehiredDate?: IsoDate;
  /** Set on a person added by the sample import (People screen), so the run can be told apart. */
  addedBySampleImport?: boolean;
  // --- Today-only fields, kept alongside (User Profile / Users list) ---
  username: string;
  userRole: string;
  activityFunction: string;
  billingEntity: string;
}

/** What happened to a person's record: the People screen's history (Chat D). */
export type PersonEventType = "added" | "transferred" | "terminated" | "rehired" | "changed";

export interface PersonEvent {
  id: string;
  personId: string;
  type: PersonEventType;
  at: IsoDate;
  /** Whether the change arrived in the Paylocity file or was made by hand in BarnVista. */
  source: PersonSource;
  /** Who made it, for a change made by hand. */
  byId: string | null;
  detail: L10n;
}

export type GroupField = "department" | "location" | "manager" | "jobTitle";

/**
 * A group is not stored: it is a rule over one grouping field. Membership is
 * computed, so a transfer changes a person's assignments on its own.
 * `values` are department names, site ids, manager person ids or job titles.
 */
export interface GroupRule {
  field: GroupField;
  values: string[];
}

// ---------------------------------------------------------------------------
// Training
// ---------------------------------------------------------------------------

export type QuestionType = "multipleChoice" | "trueFalse" | "multiSelect";

export interface Question {
  id: string;
  type: QuestionType;
  prompt: L10n;
  choices: { id: string; text: L10n }[];
  correctChoiceIds: string[];
  /** Shown after a wrong answer, when present. */
  explanation?: L10n;
  /** Written by the builder from the transcript and not yet edited by the author (labelled on screen). */
  suggested?: boolean;
}

export interface TranscriptSegment {
  /** Seconds from the start of the video. */
  start: number;
  end: number;
  text: string;
}

export interface Breakpoint {
  id: string;
  /** Seconds from the start; the video pauses here for the question. */
  time: number;
  question: Question;
}

export interface EndTest {
  passingPercent: number;
  questions: Question[];
}

export interface Training {
  id: string;
  title: L10n;
  description: L10n;
  category: string;
  subCategory: string;
  video: { durationSeconds: number; sourceLanguage: Lang; fileName: string };
  transcripts: Record<Lang, TranscriptSegment[]>;
  breakpoints: Breakpoint[];
  endTest: EndTest | null;
  /** Certification expiration period, in days. */
  expirationDays: number;
  /** Who it is assigned to: a person matching any rule is assigned. */
  assignTo: GroupRule[];
  status: "draft" | "published";
  createdById: string;
  publishedAt: IsoDate | null;
  /** New assignments are due this many days after publishing (Create a training). Seeded trainings carry none. */
  dueInDays?: number;
  /** Review state kept while a training is being built (Create a training). Dropped on publish. */
  builder?: TrainingBuilderState;
}

/**
 * What the builder is still holding for the uploader to review: the suggested
 * end-test questions that have been neither added nor dismissed. All of it is
 * staged content, labelled on screen.
 */
export interface TrainingBuilderState {
  /** No longer filled: the builder has no questions during the video. Kept so saved drafts keep their shape. */
  suggestions: Breakpoint[];
  testSuggestions: Question[];
  /** True while the title, description and category are still the suggested ones. */
  detailsSuggested: boolean;
}

export type AssignmentReason = "onboarding" | "expiration" | "autoSpread" | "transfer" | "manual";
/** What is stored. "Past due" is derived from the due date and the real clock. */
export type AssignmentProgress = "notStarted" | "inProgress" | "completed";
/** What screens show: see `assignmentStatus()` in selectors. */
export type AssignmentStatus = AssignmentProgress | "pastDue";

export interface Attempt {
  date: IsoDate;
  /** Percent, 0 to 100. */
  score: number;
  passed: boolean;
  /**
   * The answers given, by question id. Seeded attempts carry none; screens that
   * show an attempt's results read them through `attemptAnswers()`.
   */
  answers?: Record<string, string[]>;
}

export interface Assignment {
  id: string;
  personId: string;
  trainingId: string;
  assignedAt: IsoDate;
  dueDate: IsoDate;
  reason: AssignmentReason;
  progress: AssignmentProgress;
  /**
   * True for a history row replaced by a newer assignment of the same training
   * (a rehire starting over, or a new expiration cycle). Lists of what is
   * current skip these; history views show them, labelled.
   */
  superseded: boolean;
  /**
   * Why a history row was closed (Chat D): the person was terminated, moved to
   * a group that does not need the training, or was rehired and started over.
   * Older seeded history rows carry none.
   */
  closedReason?: "terminated" | "transferred" | "rehired";
  /** Furthest second of the video watched; seeking past it is blocked. */
  furthestSecond: number;
  /**
   * When the training's document / video was acknowledged. Today this is the
   * "Mark As Read" click (nothing checks that anything was opened); on the
   * Modernized side it is set when the video has been watched to the end.
   */
  readAt: IsoDate | null;
  /** Today-side detail: the Trainer picked beside "Mark As Read", when one was required. */
  readTrainerId?: string | null;
  /** Today-side detail: the trainer's Approve (true) or Deny (false) of that read; unset while it waits. */
  readVerified?: boolean | null;
  /** Set when the record was completed by a manager's in-person attendance check (no video, no test, no signature). */
  completedVia?: "inPerson";
  inPersonSessionId?: string;
  /** In-video answers by breakpoint id. Not scored. */
  inVideoAnswers: Record<string, { choiceIds: string[]; correct: boolean }>;
  attempts: Attempt[];
  completedAt: IsoDate | null;
  certifiedUntil: IsoDate | null;
}

export interface InPersonSession {
  id: string;
  title: string;
  category: string;
  date: IsoDate;
  materials: string[];
  recordedById: string;
  attendeeIds: string[];
  /**
   * The training this session counts as, when there is one (Chat D): each
   * attendee's assignment for it is completed. Without one, the session is an
   * attendance record only.
   */
  trainingId?: string | null;
  recordedAt?: IsoDate;
}

// ---------------------------------------------------------------------------
// SOPs
// ---------------------------------------------------------------------------

export interface SopVersion {
  number: number;
  publishedAt: IsoDate;
  publisherId: string;
  fileType: "docx" | "pptx" | "pdf";
  /**
   * What changed in this version; the sign-off page shows it. Seeded in both
   * languages; a summary typed by a publisher is the same text in both, as typed.
   */
  changeSummary: L10n;
  /** The file as uploaded (nothing is stored in the prototype). */
  fileName?: string;
}

export interface Sop {
  id: string;
  title: string;
  kind: "SOP" | "SDS";
  category: string;
  /** Who must sign: a person matching any rule. Empty = reference only. */
  audience: GroupRule[];
  versions: SopVersion[];
}

export interface SignOff {
  sopId: string;
  version: number;
  personId: string;
  signedAt: IsoDate;
}

// ---------------------------------------------------------------------------
// Work orders and alerts
// ---------------------------------------------------------------------------

export type WorkOrderPriority = "Emergency" | "Deadline";

/**
 * The review / approval step (new in Modernized; Passel described it on the
 * 2026-12-11 call, the current application has none). Who approves, and whether
 * every work order needs it, is plan Question 28: the prototype has the site's
 * maintenance primary or an admin approve.
 */
export type WorkOrderApprovalState = "awaiting" | "approved" | "sentBack";

export interface WorkOrderApproval {
  state: WorkOrderApprovalState;
  byId: string | null;
  at: IsoDate | null;
  /** The reviewer's note when a request is sent back. */
  note?: string;
}

export interface WorkOrder {
  id: string;
  number: string;
  siteId: string;
  location: string;
  area: string;
  asset: string;
  issue: string;
  woType: string;
  repairType: string;
  priority: WorkOrderPriority;
  status: string;
  createdAt: IsoDate;
  deadlineDate: IsoDate;
  estimatedCompletionDate: IsoDate | null;
  assignedToId: string | null;
  lastUpdated: IsoDate;
  statusHistory: { status: string; at: IsoDate; byId: string | null; comments: string }[];
  /** Set automatically when the status becomes the completed status. */
  archivedAt: IsoDate | null;
  /** Today's dashboard counts work orders raised by an audit separately ("Audit WO"). */
  fromAudit: boolean;
  /** Who raised it (the farm manager, on a site Passel owns). Null on older seeded records. */
  requestedById: string | null;
  /** Review / approval. `status` stays Pending until the request is approved. */
  approval: WorkOrderApproval;
  specialInstructions?: string;
}

export type AlertKind =
  | "trainingDue"
  | "trainingPastDue"
  | "workOrderNew"
  | "workOrderApproval"
  | "workOrderUpdated"
  | "workOrderAging"
  | "sopSignOff"
  | "monthlyManagerNotice";

export type AlertChannel = "email" | "text" | "push";

/**
 * A stored alert. The two wordings (today's and the modernized one) are
 * rendered from this record by pure functions (Chat E), not stored.
 */
export interface Alert {
  id: string;
  kind: AlertKind;
  recipientId: string;
  channels: AlertChannel[];
  createdAt: IsoDate;
  acknowledgedAt: IsoDate | null;
  workOrderId?: string;
  trainingId?: string;
  sopId?: string;
}

// ---------------------------------------------------------------------------
// Import, audits
// ---------------------------------------------------------------------------

export type ImportChangeType = "added" | "changed" | "terminated" | "rehired" | "transferred";

export interface ImportRun {
  id: string;
  date: IsoDate;
  counts: Record<ImportChangeType, number>;
  /** The people behind the counts worth showing (transfer, rehire, ...). */
  changes: { personId: string; type: ImportChangeType; detail: L10n }[];
  warnings: { personId?: string; message: L10n }[];
  /** True for the run made by "Run a sample import" on the People screen. */
  sample?: boolean;
}

/**
 * Audits (Chat J). Field names follow today's Audit list and Complete Audit
 * pages: Title, Frequency, Sub Category, Int/Ext, target dates, "Not
 * Evaluated", "Auto Fail". Every audit, site result and score is invented.
 */
export type AuditAnswer = "pass" | "fail" | "notEvaluated";

/** One line of an audit form (today: a "Standard"). */
export interface AuditItem {
  id: string;
  text: L10n;
  /** Today's "Auto Fail": failing this item fails the audit whatever the score. */
  autoFail: boolean;
}

export interface AuditForm {
  id: string;
  title: L10n;
  description: L10n;
  category: string;
  subCategory: string;
  frequency: string;
  intExt: string;
  active: boolean;
  items: AuditItem[];
}

/** One audit at one site, with today's two target dates. */
export interface AuditTarget {
  id: string;
  formId: string;
  siteId: string;
  nextTargetDate: IsoDate;
  lastTargetDate: IsoDate | null;
}

export interface AuditResultAnswer {
  answer: AuditAnswer;
  notes?: string;
  /** The work order raised from this failed item, when one was. */
  workOrderId?: string;
}

export interface AuditResult {
  id: string;
  formId: string;
  siteId: string;
  /** Today's "Taken Date": when the audit was done, which may be before it was keyed in. */
  takenDate: IsoDate;
  enteredAt: IsoDate;
  enteredById: string;
  /** Keyed in afterwards from a paper form. */
  fromPaper: boolean;
  answers: Record<string, AuditResultAnswer>;
  /** Items passed, and items evaluated ("Score: n/n"). */
  points: number;
  possible: number;
  autoFailed: boolean;
}

/** A reward level: reached at a points total within the calendar year. */
export interface RewardLevel {
  id: string;
  name: L10n;
  points: number;
}

/** Rewards setup (Chat J). What a level pays out is an HR and payroll decision. */
export interface RewardSettings {
  pointsPerTraining: number;
  firstTimeBonus: number;
  earlyBonus: number;
  /** "Early" is at least this many days before the due date. */
  earlyDays: number;
  levels: RewardLevel[];
}

// ---------------------------------------------------------------------------
// The whole demo state
// ---------------------------------------------------------------------------

export interface DemoState {
  version: number;
  /** When the seed was generated. Every seeded date is relative to this. */
  resetAt: IsoDate;
  sites: Site[];
  people: Person[];
  trainings: Training[];
  assignments: Assignment[];
  inPersonSessions: InPersonSession[];
  personEvents: PersonEvent[];
  sops: Sop[];
  signOffs: SignOff[];
  workOrders: WorkOrder[];
  alerts: Alert[];
  importRuns: ImportRun[];
  auditForms: AuditForm[];
  auditTargets: AuditTarget[];
  auditResults: AuditResult[];
  settings: DemoSettings;
}

/** Settings shown on the Alerts and Schedule screens. The first two are placeholders (plan Questions 19 and 27). */
export interface DemoSettings {
  /** A work order still not completed this many days after it was created is "aging". */
  agingDays: number;
  /** Nights of downtime before entering a higher-health site (the invented biosecurity rule). */
  downtimeNights: number;
  /** Onboarding: every assigned training is due within this many days of the start date (the request says 90). */
  onboardingDays: number;
  /** Auto-spread: at most one training per category per month, or per quarter (plan Question 12). */
  spreadCadence: "month" | "quarter";
  rewards: RewardSettings;
}

/** The four demo personas (D11). All invented. */
export type PersonaKey = "employee" | "manager" | "admin" | "sopPublisher";
