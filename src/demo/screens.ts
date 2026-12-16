import { matchPath } from "react-router-dom";
import type { PersonaKey, Role } from "@/domain";

/**
 * One entry per screen route (plan/build-spec.md, section 4). This is the single
 * source of truth for: the route list, which roles reach a screen on the
 * Modernized side, the Today screens it replaces, which build chat owns it, and
 * the "What changed" panel (D13): the request items it answers, in Passel's words.
 */
export interface ScreenMeta {
  /** Route path pattern. */
  path: string;
  /** Translation key for the Modernized title (see src/i18n). */
  titleKey: string;
  /** The Today screens this route stands for. Several = a D12 walk. */
  todayTitles: string[];
  /** The build chat that owns the screen. */
  chat: string;
  /** Roles that reach the Modernized screen. */
  roles: Role[];
  /** Also requires the designated SOP publisher flag. */
  publisherOnly?: boolean;
  /** Request items this screen answers, quoted from the project request. */
  scope: string[];
  /** Items raised outside the request that the screen answers only with the scope setting on. */
  optionScope?: string[];
}

const ALL: Role[] = ["employee", "manager", "admin"];
const MANAGERS: Role[] = ["manager", "admin"];
const ADMINS: Role[] = ["admin"];

export const SCREENS: ScreenMeta[] = [
  {
    path: "/", titleKey: "nav.home", todayTitles: ["Site Dashboard"], chat: "A", roles: ALL,
    scope: [
      "Modern UI: refresh the current interface.",
      "Option A: mobile-friendly web application that works in phone and tablet browsers.",
      "Users and roles: employees, managers, and admins, with SOP publishing owned by designated users.",
      "Visibility: managers see their direct and indirect reports. Admins see everything.",
      "English and Spanish are required.",
    ],
  },
  {
    path: "/training/new", titleKey: "nav.createTraining", chat: "C", roles: MANAGERS,
    todayTitles: ["Manage Videos", "Manage Protocol/Training", "Testing Admin", "Edit Test Questions", "Schedules"],
    scope: [
      "Creating one must be simple enough that a manager can record on an iPhone and publish in a few minutes.",
      "Upload, question setup, and test setup happen on one screen.",
      "Uploading a video automatically generates English and Spanish transcripts.",
      "The uploader is the only required reviewer.",
      "Question types: multiple choice, true/false, and multi-select.",
    ],
  },
  {
    path: "/training/:id/edit", titleKey: "nav.createTraining", chat: "C", roles: MANAGERS,
    todayTitles: ["Manage Videos", "Manage Protocol/Training", "Testing Admin", "Edit Test Questions", "Schedules"],
    scope: ["Upload, question setup, and test setup happen on one screen."],
  },
  {
    path: "/training/:id", titleKey: "screen.takeTraining", chat: "B", roles: ALL,
    todayTitles: ["Take Test", "Testing History"],
    scope: [
      "Users must watch the entire video. They can replay content already watched but cannot skip ahead to unwatched parts.",
      "In-video questions: the video pauses and the user answers before continuing. These are for learning, not scoring.",
      "If an incorrect answer is chosen, optionally share an explanation on why it was wrong.",
      "End test (optional per training): a passing score certifies the user. On a fail, allow a retake and record the failed attempt.",
      "When both language versions of a video exist, show the one matching the user's language preference.",
    ],
  },
  {
    path: "/training", titleKey: "nav.myTraining", chat: "B", roles: ALL,
    todayTitles: ["Activity Alerts", "Protocol / Training", "Training / Testing"],
    scope: [
      "Trainings are videos with questions during playback, a test at the end, or both.",
      "The training stays due until a passing score is achieved.",
      "English and Spanish are required.",
    ],
  },
  {
    path: "/people", titleKey: "nav.people", chat: "D", roles: ADMINS,
    todayTitles: ["Users", "User Profile", "Activity Function", "Employee Rehire", "Trigger Day 1 Alerts"],
    scope: [
      "The roster comes from a weekly Paylocity SFTP import. No manual roster changes in BarnVista during onboarding or offboarding.",
      "Grouping fields: Department, Location, Manager, Job Title.",
      "Most users are in Paylocity, but we still want to be able to manually create users and assign fields.",
      "Terminations: deactivate the user and keep their full training history.",
      "Rehires: start their training over.",
      "Transfers and role changes: the user moves to their new group and picks up that group's training assignments.",
    ],
  },
  {
    path: "/schedule", titleKey: "nav.schedule", chat: "D", roles: ADMINS,
    todayTitles: ["Schedules", "Edit Target Dates"],
    scope: [
      "Assignment: each training is assigned to the groups that need it.",
      "Onboarding: all assigned trainings are due within 90 days of onboarding.",
      "Expiration: each training has a certification expiration period and is reassigned on that cycle.",
      "Auto spread out: after onboarding, due dates are staggered by category so a user gets a steady cadence.",
    ],
  },
  {
    path: "/in-person", titleKey: "nav.inPerson", chat: "D", roles: MANAGERS,
    todayTitles: ["Protocol / Training (Mark As Read with Trainer)"],
    scope: [
      "Managers record in-person sessions in BarnVista. Attendees do not need to log in.",
      "The manager's checkbox is enough for compliance. No attendee signatures are required.",
      "Managers can only record attendance for their own reports, direct and indirect.",
    ],
  },
  {
    path: "/work-orders", titleKey: "nav.workOrders", chat: "E", roles: MANAGERS,
    todayTitles: ["Work Orders", "Work Order Grid", "Add work order"],
    scope: [
      "Completed work orders are archived automatically.",
      "Archiving: completed work orders are hidden from active lists but remain searchable and included in reports.",
    ],
    optionScope: [
      "From the 12/11 call: the farm manager creates a work order, then review and approval, then tracking.",
      "From the 12/11 call: the maintenance team weighs biosecurity (which sites they may move between) against the priority of the work order.",
    ],
  },
  {
    path: "/alerts", titleKey: "nav.alerts", chat: "E", roles: ADMINS,
    todayTitles: ["Alerts", "Work order email", "Monday Activity Alerts email"],
    scope: [
      "Alert content: each alert states what it is about (for example the work order, site, and status), not just a prompt to log in.",
      "Alert channels: email, text, and push notifications.",
      "Notification directory: each site has an assigned maintenance primary and backup who are alerted about that site's work orders.",
      "They should get alerted about new and aging workorders.",
      "From the 12/11 call: push notifications, because the maintenance team is on the road all day, every day.",
    ],
  },
  {
    path: "/sops/:id", titleKey: "nav.sops", chat: "F", roles: ALL,
    todayTitles: ["Protocol / Training (Mark As Read)", "Reading History"],
    scope: [
      "Sign-off page: when a document is updated, assigned employees confirm they have read and understand the changes.",
      "Versioning: keep every version and track who signed off on which version.",
    ],
  },
  {
    path: "/sops", titleKey: "nav.sops", chat: "F", roles: ALL,
    todayTitles: ["Documents", "Protocol / Training (Mark As Read)", "Reading History"],
    scope: [
      "BarnVista stores SOPs and SDS documents with version history.",
      "Most SOPs are stored as Word or PowerPoint documents and get exported to PDF for distribution. These filetypes should be supported.",
      "Publishing an updated SOP sends a sign-off task to the affected employees.",
      "SOP publishing owned by designated users.",
    ],
  },
  {
    path: "/audits", titleKey: "nav.audits", chat: "J", roles: ADMINS,
    todayTitles: ["Audit", "Complete Audit"],
    scope: [
      "Audits: these stay in BarnVista, with scoring recorded over time.",
      "Metrics: training compliance, test scores by individual and group, work order outstanding and completion, and audit results.",
      "From the 12/11 call: import audit forms and edit the questions as we see fit.",
      "From the 12/11 call: phones may not be allowed in the sow farms, so auditors fill in paper and key the numbers in afterwards.",
    ],
  },
  {
    path: "/rewards", titleKey: "nav.rewards", chat: "J", roles: MANAGERS,
    todayTitles: ["Rewards (nothing today)"],
    scope: [
      "From the 12/15 demo: points for completed trainings, with reward levels set by an admin.",
      "From the 12/11 call: for 2027 the safety side plans to tie bonuses to completing issued trainings.",
    ],
  },
  {
    path: "/dashboards", titleKey: "nav.dashboards", chat: "G", roles: MANAGERS,
    todayTitles: ["Admin Dashboard", "My Reports", "Open Tests Report"],
    scope: [
      "Metrics: training compliance, test scores by individual and group, work order outstanding and completion, and audit results.",
      "Sorting and filtering: by group (department, location, manager, job title).",
      "Visibility: managers see their direct and indirect reports. Admins see everything.",
      "Exports: Excel, CSV, and PDF.",
      "Monthly notices go to each management structure listing upcoming and past due trainings for their people.",
    ],
  },
];

/** The screen a pathname belongs to (first match; specific patterns are listed first). */
export const screenForPath = (pathname: string): ScreenMeta | null =>
  SCREENS.find((s) => matchPath({ path: s.path, end: true }, pathname)) ?? null;

/** Routes that are not BarnVista screens: the switches do not apply to them. */
const INTERNAL_PREFIXES = ["/feedback", "/catalog", "/profile", "/launcher"];
export const isInternalPath = (pathname: string): boolean =>
  INTERNAL_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));

export const canReach = (screen: ScreenMeta, role: Role, sopPublisher: boolean): boolean =>
  screen.roles.includes(role) && (!screen.publisherOnly || sopPublisher);

// ---- Modernized navigation (role-based) ---------------------------------------------

export interface NavEntry {
  key: string;
  to: string;
  labelKey: string;
  icon: "home" | "training" | "sops" | "team" | "inPerson" | "workOrders" | "people" | "schedule" | "create" | "alerts" | "dashboards" | "publish" | "audits" | "rewards";
  /** Sidebar section: the person's own work, their team, or set-up (admin and builder screens). */
  group: "me" | "team" | "setup";
  /** Outside the base quote (plan/delivery-backlog.md): hidden unless the scope setting is on. */
  option?: boolean;
  /** Paths that light this entry up. */
  match: (pathname: string, search: URLSearchParams) => boolean;
}

const at = (path: string) => (pathname: string) => pathname === path || pathname.startsWith(`${path}/`);

const NAV: (NavEntry & { roles: Role[]; publisherOnly?: boolean })[] = [
  { key: "home", group: "me", option: true, to: "/", labelKey: "nav.home", icon: "home", roles: ALL, match: (p, s) => p === "/" && s.get("tab") !== "team" },
  { key: "training", group: "me", to: "/training", labelKey: "nav.myTraining", icon: "training", roles: ALL, match: (p) => at("/training")(p) && !p.startsWith("/training/new") && !p.endsWith("/edit") },
  { key: "sops", group: "me", to: "/sops", labelKey: "nav.sops", icon: "sops", roles: ALL, match: (p, s) => at("/sops")(p) && s.get("action") !== "publish" },
  { key: "publish", group: "me", to: "/sops?action=publish", labelKey: "nav.publishSop", icon: "publish", roles: ALL, publisherOnly: true, match: (p, s) => p === "/sops" && s.get("action") === "publish" },
  { key: "team", group: "team", option: true, to: "/?tab=team", labelKey: "nav.myTeam", icon: "team", roles: ["manager"], match: (p, s) => p === "/" && s.get("tab") === "team" },
  { key: "dashboards", group: "team", to: "/dashboards", labelKey: "nav.dashboards", icon: "dashboards", roles: MANAGERS, match: at("/dashboards") },
  { key: "workOrders", group: "team", to: "/work-orders", labelKey: "nav.workOrders", icon: "workOrders", roles: MANAGERS, match: at("/work-orders") },
  { key: "inPerson", group: "team", to: "/in-person", labelKey: "nav.inPerson", icon: "inPerson", roles: MANAGERS, match: at("/in-person") },
  { key: "audits", group: "team", to: "/audits", labelKey: "nav.audits", icon: "audits", roles: ADMINS, match: at("/audits") },
  { key: "rewardsTeam", group: "team", to: "/rewards", labelKey: "nav.rewards", icon: "rewards", roles: ["manager"], match: at("/rewards") },
  { key: "create", group: "setup", to: "/training/new", labelKey: "nav.createTraining", icon: "create", roles: MANAGERS, match: (p) => p.startsWith("/training/new") || (p.startsWith("/training/") && p.endsWith("/edit")) },
  { key: "schedule", group: "setup", to: "/schedule", labelKey: "nav.schedule", icon: "schedule", roles: ADMINS, match: at("/schedule") },
  { key: "people", group: "setup", to: "/people", labelKey: "nav.people", icon: "people", roles: ADMINS, match: at("/people") },
  { key: "alerts", group: "setup", to: "/alerts", labelKey: "nav.alerts", icon: "alerts", roles: ADMINS, match: at("/alerts") },
  { key: "rewards", group: "setup", to: "/rewards", labelKey: "nav.rewards", icon: "rewards", roles: ADMINS, match: at("/rewards") },
];

/** The sidebar sections, in order. The first has no heading. */
export const NAV_GROUPS: { key: NavEntry["group"]; labelKey: string | null }[] = [
  { key: "me", labelKey: null },
  { key: "team", labelKey: "nav.group.team" },
  { key: "setup", labelKey: "nav.group.setup" },
];

/** Which entries get a place on the phone tab bar first; the rest sit under More. */
export const PHONE_TAB_ORDER: string[] = ["home", "training", "workOrders", "dashboards", "sops", "publish"];

/**
 * Role-based navigation (spec 4.0; Home and My team only with the scope
 * setting on): employee has Home, My training, SOPs;
 * manager adds My team, In-person, Work orders, Create a training and
 * Dashboards (and, since Chat J, their team's Rewards); admin adds Audits,
 * People, Schedule, Alerts and the Rewards setup; the SOP publisher adds
 * Publish. (Managers get Create a training and Dashboards because the request
 * has managers creating trainings and seeing their own reports' numbers.)
 */
export const navFor = (role: Role, sopPublisher: boolean, options = false): NavEntry[] =>
  NAV.filter((n) => n.roles.includes(role) && (!n.publisherOnly || sopPublisher) && (options || !n.option));

/**
 * Where a person lands. The role Homes are outside the base quote, so with the
 * scope setting off an employee lands on My training and a manager or an admin
 * on Dashboards (plan/delivery-backlog.md, fourth trim).
 */
export const landingFor = (role: Role, options: boolean): string =>
  options ? "/" : role === "employee" ? "/training" : "/dashboards";

/** Persona labels for the Demo menu and the sign-in page. */
export const PERSONAS: { key: PersonaKey; labelKey: string; noteKey: string }[] = [
  { key: "employee", labelKey: "persona.employee", noteKey: "persona.employee.note" },
  { key: "manager", labelKey: "persona.manager", noteKey: "persona.manager.note" },
  { key: "admin", labelKey: "persona.admin", noteKey: "persona.admin.note" },
  { key: "sopPublisher", labelKey: "persona.sopPublisher", noteKey: "persona.sopPublisher.note" },
];
