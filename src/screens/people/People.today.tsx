import { useMemo, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BellRing, Briefcase, UserCog, UserRoundCheck, Users } from "lucide-react";
import {
  ACTIVITY_FUNCTIONS,
  ACTIVITY_FUNCTION_BY_DEPARTMENT,
  DIVISIONS,
  TODAY_ROLE_NAMES,
  fullName,
  inOnboarding,
  personById,
  rehirePerson,
  siteById,
  terminatePerson,
  todaySchedules,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type DemoState,
  type Person,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { US_STATES } from "@/data/usStates";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLabel, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

type Step = "users" | "profile" | "af" | "rehire" | "day1";
const STEPS: Step[] = ["users", "profile", "af", "rehire", "day1"];

/** Today's numeric User ID: invented, stable for a person within one reset. */
const userId = (state: DemoState, p: Person) => 4100 + state.people.indexOf(p);

// ---- User Profile: the fields, in today's order ----------------------------------------------

type ProfileField =
  | { kind: "text"; label: string; key: string; required?: boolean; note?: string; width?: string }
  | { kind: "select"; label: string; key: string; required?: boolean; note?: string }
  | { kind: "yesno"; label: string; key: string; note?: string }
  | { kind: "multi"; label: string; key: string; note?: string };

/**
 * Real: every label on the current User Profile page, in its order (read from
 * the page's markup; labels only). Password is shown for a new user only.
 */
const PROFILE_FIELDS: ProfileField[] = [
  { kind: "text", label: "Username", key: "username", required: true },
  { kind: "text", label: "Password:", key: "password", required: true, note: "The user must change this password on their first log in to the system" },
  { kind: "text", label: "Email", key: "email", required: true, width: "w-80" },
  { kind: "text", label: "First Name", key: "firstName", required: true },
  { kind: "text", label: "Last Name", key: "lastName", required: true },
  { kind: "text", label: "Address", key: "address", width: "w-80" },
  { kind: "text", label: "City", key: "city" },
  { kind: "select", label: "State", key: "state", required: true },
  { kind: "text", label: "Zip", key: "zip", width: "w-24" },
  { kind: "text", label: "Phone", key: "phone" },
  { kind: "select", label: "Role", key: "role", required: true },
  { kind: "select", label: "Reports To", key: "reportsTo", required: true },
  { kind: "select", label: "Billing Entity", key: "billingEntity", required: true },
  { kind: "yesno", label: "Can Create Work Orders?", key: "canCreateWo" },
  { kind: "yesno", label: "Only See Assigned Work Orders?", key: "onlyAssigned", note: "Only used for Vendor Employees" },
  { kind: "yesno", label: "Do you want Alerts sent to your Email?", key: "alertsEmail" },
  { kind: "yesno", label: "Do you want Alerts created for items you edit?", key: "alertsEdit" },
  { kind: "text", label: "In what city were you born?", key: "bornCity", note: "This is a security verification question." },
  { kind: "yesno", label: "Can Accept Vendor/Owner Management?", key: "canAccept" },
  { kind: "yesno", label: "Can Add Documents?", key: "canAddDocs" },
  { kind: "yesno", label: "Can Manage Invoices?", key: "canInvoices" },
  { kind: "yesno", label: "Can Edit Audits?", key: "canAudits" },
  { kind: "yesno", label: "Can Edit Assets?", key: "canAssets" },
  { kind: "text", label: "Hire Date", key: "hireDate", width: "w-32" },
  { kind: "text", label: "Start Date", key: "startDate", width: "w-32" },
  { kind: "select", label: "Vendor", key: "vendor", note: "Do not select unless this user is a Vendor Employee" },
  { kind: "select", label: "Reports To Vendor User", key: "reportsToVendor", note: "Do not select unless this user is a Vendor Employee" },
  { kind: "yesno", label: "Create/Edit Site Info?", key: "siteInfo" },
  { kind: "text", label: "PQA Plus Number", key: "pqaNumber" },
  { kind: "text", label: "PQA Plus Expiration Date", key: "pqaDate", width: "w-32" },
  { kind: "yesno", label: "Needs PQA Plus Certification?", key: "needsPqa" },
  { kind: "text", label: "TQA Expiration Date", key: "tqaDate", width: "w-32" },
  { kind: "yesno", label: "Needs TQA Certification?", key: "needsTqa" },
  { kind: "text", label: "CPR/First Certification Expiration Date", key: "cprDate", width: "w-32" },
  { kind: "text", label: "Hourly Rate", key: "hourlyRate", width: "w-24" },
  { kind: "yesno", label: "Active", key: "active" },
  { kind: "multi", label: "Activity Function", key: "activityFunction", note: "Select all that apply" },
  { kind: "multi", label: "Assign User To Sites", key: "sites", note: "Select all that apply" },
];
const REQUIRED_MESSAGE: Record<string, string> = { state: "State required", role: "Role required", reportsTo: "Reports To required", billingEntity: "Billing Entity required" };

/**
 * People, Today (spec 4.3, D12): how a person is kept in the current
 * application, in five steps, all by hand.
 *
 *   1. Users                  the list, seven filters, Export to Excel
 *   2. User Profile           one long form per person
 *   3. Activity Function      the job-function grouping and its Trainers
 *   4. Employee Rehire        pick employees, press Rehire
 *   5. Trigger Day 1 Alerts   pick schedules and employees, create alerts
 *
 * Labels and their order come from a read-only reading of the five pages'
 * markup (labels only; no code is copied). The Active flag on User Profile and
 * the Rehire button change the shared records, so a flip to Modernized shows
 * the same person; everything else validates as today and stores nothing.
 */
export const PeopleToday = () => {
  const [params] = useSearchParams();
  const to = useScreenTo();
  const requested = params.get("step") as Step | null;
  const step: Step = requested && STEPS.includes(requested) ? requested : "users";
  const steps = [
    { label: "Users", to: to("/people") },
    { label: "User Profile", to: to("/people?step=profile") },
    { label: "Activity Function", to: to("/people?step=af") },
    { label: "Employee Rehire", to: to("/people?step=rehire") },
    { label: "Trigger Day 1 Alerts", to: to("/people?step=day1") },
  ];
  // Password is asked for a new user only, so an existing user's page has one field fewer.
  const fields = PROFILE_FIELDS.length;
  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={steps}
        current={STEPS.indexOf(step)}
        note={
          <span data-testid="today-people-note">
            Today every person is typed in by hand: <strong>5 pages</strong>, and <strong data-testid="today-profile-count">{fields} fields</strong> on User Profile alone, none of them
            Department, Job Title or a language. Nothing arrives from payroll; a new hire's alerts are created by hand on the last page.
          </span>
        }
      />
      {step === "users" ? <UsersList /> : step === "profile" ? <UserProfile /> : step === "af" ? <ActivityFunctionPage /> : step === "rehire" ? <Rehire /> : <Day1 />}
    </div>
  );
};

// ---- 1. Users --------------------------------------------------------------------------

const UsersList = () => {
  const state = useDomain();
  const to = useScreenTo();
  const blank = { active: "", division: "", site: "", siteGroup: "", keyword: "", af: "", billing: "" };
  const [pending, setPending] = useState(blank);
  const [filter, setFilter] = useState(blank);
  const [note, setNote] = useState(false);
  const billingEntities = useMemo(() => [...new Set(state.people.map((p) => p.billingEntity))].sort(), [state.people]);

  const rows = state.people
    .filter((p) => !filter.active || (filter.active === "Active") === (p.status === "active"))
    .filter((p) => !filter.division || siteById(state, p.siteId)?.division === filter.division)
    .filter((p) => !filter.site || p.siteId === filter.site)
    .filter((p) => !filter.af || p.activityFunction === filter.af)
    .filter((p) => !filter.billing || p.billingEntity === filter.billing)
    .filter((p) => !filter.keyword.trim() || `${fullName(p)} ${p.username}`.toLowerCase().includes(filter.keyword.trim().toLowerCase()))
    .sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName));

  const select = (label: string, key: keyof typeof blank, options: { value: string; label: string }[]) => (
    <label className="flex flex-col gap-1">
      <span className={todayLabel}>{label}</span>
      <select value={pending[key]} onChange={(e) => setPending({ ...pending, [key]: e.target.value })} className={cn(todayInput, "w-44")} data-testid={`today-users-${key}`}>
        <option value="">-- All --</option>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </label>
  );
  const plain = (list: readonly string[]) => list.map((v) => ({ value: v, label: v }));

  return (
    <TodayCard title="Users" icon={<Users className="h-5 w-5" aria-hidden />}>
      <p className="mb-3">
        <Link to={to("/people?step=profile&user=new")} className={todayButtonPrimary} data-testid="today-create-user">Create New User</Link>
      </p>
      <fieldset className="mb-3 rounded border border-border p-3">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3" data-testid="today-users-filters">
          {select("Active Filter", "active", plain(["Active", "Inactive"]))}
          {select("Division Filter", "division", plain(DIVISIONS))}
          {select("Site Filter", "site", state.sites.map((s) => ({ value: s.id, label: s.name })))}
          {select("Site Group Filter", "siteGroup", [])}
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Keyword Filter</span>
            <input value={pending.keyword} onChange={(e) => setPending({ ...pending, keyword: e.target.value })} className={cn(todayInput, "w-44")} data-testid="today-users-keyword" />
          </label>
          {select("Activity Function Filter", "af", plain(ACTIVITY_FUNCTIONS))}
          {select("Billing Entity Filter", "billing", plain(billingEntities))}
          <button type="button" className={todayButton} onClick={() => setFilter(pending)} data-testid="today-users-filter">Filter</button>
          <button type="button" className={todayButton} onClick={() => { setPending(blank); setFilter(blank); }}>Clear</button>
        </div>
      </fieldset>
      <p className="mb-2 flex items-center gap-3">
        <button type="button" className={todayButton} onClick={() => setNote(true)}>Export to Excel</button>
        <span className="text-sm text-muted-foreground" data-testid="today-users-count">{rows.length} users</span>
      </p>
      {note && <p role="status" className="mb-2 rounded border border-border p-2 text-sm">In BarnVista today this downloads the list as an Excel file. The prototype does not produce the file.</p>}
      <table className={todayTable} data-testid="today-users-table">
        <thead>
          <tr>
            {["User ID", "Last Name", "First Name", "Username", "Reports To", "Active", "Activity Function", "Billing Entity", "Action"].map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={9} className={todayTd}>There were no Users found.</td></tr>}
          {rows.map((p) => {
            const manager = personById(state, p.managerId);
            return (
              <tr key={p.id} className="hover:bg-muted" data-testid="today-user-row" data-person={p.id} data-active={p.status === "active" ? "Yes" : "No"}>
                <td className={todayTd}>{userId(state, p)}</td>
                <td className={todayTd}>{p.lastName}</td>
                <td className={todayTd}>{p.firstName}</td>
                <td className={todayTd}>{p.username}</td>
                <td className={todayTd}>{manager ? fullName(manager) : ""}</td>
                <td className={todayTd}>{p.status === "active" ? "Yes" : "No"}</td>
                <td className={todayTd}>{p.activityFunction}</td>
                <td className={todayTd}>{p.billingEntity}</td>
                <td className={todayTd}><Link to={to(`/people?step=profile&user=${p.id}`)} className={todayLink}>Edit</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">User IDs, usernames and Billing Entities are the prototype's stand-ins. Site Groups live in the database and are not known yet.</p>
    </TodayCard>
  );
};

// ---- 2. User Profile ---------------------------------------------------------------------

const Row = ({ label, required, note, children }: { label: string; required?: boolean; note?: string; children: ReactNode }) => (
  <>
    <span className={cn(todayLabel, "pt-1.5")}>{label}{required ? " *" : ""}</span>
    <div>
      {children}
      {note && <p className="mt-0.5 text-xs italic text-muted-foreground">{note}</p>}
    </div>
  </>
);

const UserProfile = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const to = useScreenTo();
  const [params] = useSearchParams();
  const requested = params.get("user");
  const isNew = requested === "new";
  const person = isNew ? undefined : personById(state, requested) ?? viewer;
  const manager = person ? personById(state, person.managerId) : undefined;

  const initial = (): Record<string, string> => ({
    username: person?.username ?? "",
    password: "",
    email: person?.email ?? "",
    firstName: person?.firstName ?? "",
    lastName: person?.lastName ?? "",
    address: "", city: "", state: person ? US_STATES[0].code : "", zip: "", phone: "",
    role: person?.userRole ?? "",
    reportsTo: manager?.id ?? "",
    billingEntity: person?.billingEntity ?? "",
    canCreateWo: person && person.role !== "employee" ? "Yes" : "No",
    onlyAssigned: "No", alertsEmail: "Yes", alertsEdit: "No", bornCity: "",
    canAccept: "No", canAddDocs: person?.sopPublisher || person?.role === "admin" ? "Yes" : "No", canInvoices: "No", canAudits: person?.role === "admin" ? "Yes" : "No", canAssets: "No",
    hireDate: person ? formatDateToday(person.hireDate) : "",
    startDate: person ? formatDateToday(person.startDate) : "",
    vendor: "", reportsToVendor: "", siteInfo: person?.role === "admin" ? "Yes" : "No",
    pqaNumber: "", pqaDate: "", needsPqa: "No", tqaDate: "", needsTqa: "No", cprDate: "", hourlyRate: "",
    active: !person || person.status === "active" ? "Yes" : "No",
  });
  const [values, setValues] = useState(initial);
  const [message, setMessage] = useState<{ failed: boolean; lines: string[] } | null>(null);
  const set = (key: string, value: string) => setValues((v) => ({ ...v, [key]: value }));

  const fields = PROFILE_FIELDS.filter((f) => isNew || f.key !== "password");
  const managers = state.people.filter((p) => p.status === "active" && p.role !== "employee").sort((a, b) => a.lastName.localeCompare(b.lastName));
  const billingEntities = [...new Set(state.people.map((p) => p.billingEntity))].sort();
  const optionsFor = (key: string): { value: string; label: string }[] =>
    key === "state" ? US_STATES.map((s) => ({ value: s.code, label: s.name }))
    : key === "role" ? TODAY_ROLE_NAMES.map((r) => ({ value: r, label: r }))
    : key === "reportsTo" ? managers.map((m) => ({ value: m.id, label: fullName(m) }))
    : key === "billingEntity" ? billingEntities.map((b) => ({ value: b, label: b }))
    : [];

  const submit = () => {
    const missing = fields
      .filter((f) => "required" in f && f.required && !values[f.key]?.trim())
      .map((f) => REQUIRED_MESSAGE[f.key] ?? `${f.label.replace(":", "")} required`);
    if (missing.length) return setMessage({ failed: true, lines: missing });
    if (person && person.status === "active" && values.active === "No") {
      updateDomain((s) => terminatePerson(s, person.id, viewer));
      return setMessage({ failed: false, lines: [`${fullName(person)} is now inactive. This is the one change the prototype stores from this page: flip to Modernized to see the same person deactivated, with the training history kept.`] });
    }
    if (person && person.status === "terminated" && values.active === "Yes") {
      return setMessage({ failed: false, lines: ["Nothing is stored. In BarnVista today, setting Active back to Yes does not start training over: that is the separate Employee Rehire page (step 4)."] });
    }
    setMessage({ failed: false, lines: [isNew ? "Nothing is stored in the prototype. In BarnVista today this creates the user; Activity Function, site assignment and day-one alerts are then set by hand." : "Nothing is stored in the prototype."] });
  };

  return (
    <TodayCard title="User Profile" icon={<UserCog className="h-5 w-5" aria-hidden />}>
      <p className="mb-3"><Link to={to("/people")} className={todayLink}>Return To User List</Link></p>
      {message && (
        <div role="alert" className={cn("mb-3 rounded border p-2 text-sm", message.failed ? "border-destructive text-destructive" : "border-border text-foreground")} data-testid="today-profile-message">
          {message.failed && <p className="font-semibold">Submittal failed</p>}
          <ul className={message.failed ? "list-disc pl-5" : ""}>{message.lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
      <p className="mb-2 text-xs text-muted-foreground">Required Items *</p>
      <div className="grid max-w-4xl grid-cols-[20rem_1fr] items-start gap-x-3 gap-y-2" data-testid="today-profile-form" data-fields={fields.length}>
        {fields.map((f) => (
          <Row key={f.key} label={f.label} required={"required" in f ? f.required : false} note={f.note}>
            {f.kind === "text" && <input value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label} data-field={f.key} className={cn(todayInput, f.width ?? "w-56")} />}
            {f.kind === "select" && (
              <select value={values[f.key] ?? ""} onChange={(e) => set(f.key, e.target.value)} aria-label={f.label} data-field={f.key} className={cn(todayInput, "w-56")}>
                <option value="">--Please Select--</option>
                {optionsFor(f.key).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            )}
            {f.kind === "yesno" && (
              <span className="flex items-center gap-4 pt-1.5 text-sm" role="radiogroup" aria-label={f.label} data-field={f.key}>
                {["Yes", "No"].map((v) => (
                  <label key={v} className="flex items-center gap-1.5">
                    <input type="radio" name={`pf-${f.key}`} checked={values[f.key] === v} onChange={() => set(f.key, v)} data-testid={f.key === "active" ? `today-active-${v}` : undefined} /> {v}
                  </label>
                ))}
              </span>
            )}
            {f.kind === "multi" && f.key === "activityFunction" && (
              <select multiple size={5} aria-label={f.label} data-field={f.key} defaultValue={person ? [person.activityFunction] : []} className={cn(todayInput, "h-auto w-56")}>
                {ACTIVITY_FUNCTIONS.map((a) => (
                  <option key={a}>{a}</option>
                ))}
              </select>
            )}
            {f.kind === "multi" && f.key === "sites" && (
              <>
                <button type="button" className={cn(todayLink, "mb-1 block text-sm")}>remove all</button>
                <select multiple size={6} aria-label={f.label} data-field={f.key} defaultValue={person ? [person.siteId] : []} className={cn(todayInput, "h-auto w-72")}>
                  {state.sites.map((s) => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </>
            )}
          </Row>
        ))}
      </div>
      <p className="mt-4">
        <button type="button" className={todayButtonPrimary} onClick={submit} data-testid="today-profile-submit">Submit</button>
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        Address, phone, certification and rate fields are left empty, and State shows the first on the list: the prototype holds no such data. Which of today's roles and permissions each person has is the prototype's guess.
      </p>
    </TodayCard>
  );
};

// ---- 3. Activity Function ----------------------------------------------------------------

// TBC: real option list (descriptions live in the database)
const AF_DESCRIPTION: Record<string, string> = {
  "Corp Admin": "Office and administration staff",
  "Mill General": "Feed mill operators and drivers",
  "Livestock Driver": "Livestock transport and truck wash",
  "Animal Care": "Sow farm, nursery and finisher staff",
  Maintenance: "Maintenance shop",
};

const ActivityFunctionPage = () => {
  const state = useDomain();
  const to = useScreenTo();
  const [params] = useSearchParams();
  const [keyword, setKeyword] = useState("");
  const [applied, setApplied] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const open = ACTIVITY_FUNCTIONS.find((a) => a === params.get("af"));

  if (open) {
    const departments = Object.entries(ACTIVITY_FUNCTION_BY_DEPARTMENT).filter(([, v]) => v === open).map(([k]) => k);
    // Stand-in: today's Trainers are picked by hand; here, the managers of that Activity Function's people.
    const trainers = state.people.filter((p) => p.status === "active" && p.role === "manager" && departments.includes(p.department));
    const everyone = state.people.filter((p) => p.status === "active").sort((a, b) => a.lastName.localeCompare(b.lastName));
    return (
      <TodayCard title="Activity Function" icon={<Briefcase className="h-5 w-5" aria-hidden />}>
        <p className="mb-3"><Link to={to("/people?step=af")} className={todayLink}>Return To Activity Function List</Link></p>
        {note && <p role="status" className="mb-3 rounded border border-border p-2 text-sm">{note}</p>}
        <p className="mb-2 text-xs text-muted-foreground">Required Items *</p>
        <div className="grid max-w-3xl grid-cols-[14rem_1fr] items-center gap-x-3 gap-y-2" data-testid="today-af-form">
          <label className={todayLabel} htmlFor="af-name">Activity Function *</label>
          <input id="af-name" defaultValue={open} className={cn(todayInput, "w-72")} />
          <label className={todayLabel} htmlFor="af-desc">Description</label>
          <input id="af-desc" defaultValue={AF_DESCRIPTION[open] ?? ""} className={cn(todayInput, "w-96")} />
        </div>
        <p className="mt-3 flex gap-2">
          <button type="button" className={todayButtonPrimary} onClick={() => setNote("Nothing is stored in the prototype.")}>Save</button>
          <button type="button" className={todayButton} onClick={() => setNote("Nothing is deleted in the prototype.")}>Delete</button>
        </p>
        <p className={cn(todayLabel, "mt-5")}>Trainers</p>
        <p className="text-xs text-muted-foreground">Select all that apply</p>
        <select multiple size={6} aria-label="Trainers" className={cn(todayInput, "mt-1 h-auto w-80")}>
          {everyone.map((p) => (
            <option key={p.id}>{fullName(p)}</option>
          ))}
        </select>
        <p className="mt-2"><button type="button" className={todayButton} onClick={() => setNote("Nothing is stored in the prototype.")}>Add Trainer(s) to Activity Function</button></p>
        <p className={cn(todayLabel, "mt-5")}>Trainers for this Activity Function:</p>
        <table className={cn(todayTable, "mt-1 min-w-[480px] max-w-2xl")} data-testid="today-af-trainers">
          <thead>
            <tr>
              <th className={todayTh}>Employee ID</th>
              <th className={todayTh}>Trainer</th>
              <th className={todayTh}>Action</th>
            </tr>
          </thead>
          <tbody>
            {trainers.length === 0 && <tr><td colSpan={3} className={todayTd}>None.</td></tr>}
            {trainers.map((p) => (
              <tr key={p.id}>
                <td className={todayTd}>{userId(state, p)}</td>
                <td className={todayTd}>{fullName(p)}</td>
                <td className={todayTd}><span className={todayLink}>Remove</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </TodayCard>
    );
  }

  const rows = ACTIVITY_FUNCTIONS.filter((a) => !applied.trim() || `${a} ${AF_DESCRIPTION[a] ?? ""}`.toLowerCase().includes(applied.trim().toLowerCase()));
  return (
    <TodayCard title="Activity Function" icon={<Briefcase className="h-5 w-5" aria-hidden />}>
      <p className="mb-3"><Link to={to(`/people?step=af&af=${encodeURIComponent(ACTIVITY_FUNCTIONS[0])}`)} className={todayButtonPrimary}>Add Activity Function</Link></p>
      <fieldset className="mb-3 rounded border border-border p-3">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Keyword Filter</span>
            <input value={keyword} onChange={(e) => setKeyword(e.target.value)} className={cn(todayInput, "w-56")} />
          </label>
          <button type="button" className={todayButton} onClick={() => setApplied(keyword)}>Filter</button>
          <button type="button" className={todayButton} onClick={() => { setKeyword(""); setApplied(""); }}>Clear</button>
        </div>
      </fieldset>
      <table className={todayTable} data-testid="today-af-table">
        <thead>
          <tr>
            <th className={todayTh}>Activity Function ID</th>
            <th className={todayTh}>Activity Function</th>
            <th className={todayTh}>Description</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((a) => (
            <tr key={a} className="hover:bg-muted">
              <td className={todayTd}>{31 + ACTIVITY_FUNCTIONS.indexOf(a)}</td>
              <td className={todayTd}>{a}</td>
              <td className={todayTd}>{AF_DESCRIPTION[a] ?? ""}</td>
              <td className={todayTd}><Link to={to(`/people?step=af&af=${encodeURIComponent(a)}`)} className={todayLink}>Edit</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        Corp Admin, Mill General and Livestock Driver are real names seen in the live application; the other two, every ID and every description are the prototype's stand-ins.
      </p>
    </TodayCard>
  );
};

// ---- 4. Employee Rehire --------------------------------------------------------------------

const Rehire = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const [keyword, setKeyword] = useState("");
  const [applied, setApplied] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const inactive = state.people
    .filter((p) => p.status === "terminated")
    .filter((p) => !applied.trim() || fullName(p).toLowerCase().includes(applied.trim().toLowerCase()))
    .sort((a, b) => a.lastName.localeCompare(b.lastName));

  const rehire = () => {
    if (picked.length === 0) return setMessage("Select at least one employee.");
    const names = picked.map((id) => personById(state, id)).filter((p): p is Person => Boolean(p)).map(fullName);
    updateDomain((s) => picked.reduce((next, id) => rehirePerson(next, id, viewer), s));
    setPicked([]);
    setMessage(`Rehired: ${names.join(", ")}. Flip to Modernized to see training start over, with the earlier history kept.`);
  };

  return (
    <TodayCard title="Employee Rehire" icon={<UserRoundCheck className="h-5 w-5" aria-hidden />}>
      {message && <p role="status" className="mb-3 rounded border border-border p-2 text-sm" data-testid="today-rehire-message">{message}</p>}
      <fieldset className="mb-3 rounded border border-border p-3">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Keyword Filter</span>
            <input value={keyword} onChange={(e) => setKeyword(e.target.value)} className={cn(todayInput, "w-56")} />
          </label>
          <button type="button" className={todayButton} onClick={() => setApplied(keyword)}>Filter</button>
          <button type="button" className={todayButton} onClick={() => { setKeyword(""); setApplied(""); }}>Clear</button>
        </div>
      </fieldset>
      <p className={todayLabel}>Select Employees:</p>
      <p className="text-xs text-muted-foreground">Select all that apply</p>
      <select
        multiple
        size={8}
        aria-label="Select Employees"
        value={picked}
        onChange={(e) => setPicked(Array.from(e.target.selectedOptions, (o) => o.value))}
        className={cn(todayInput, "mt-1 h-auto w-80")}
        data-testid="today-rehire-list"
      >
        {inactive.map((p) => (
          <option key={p.id} value={p.id}>{p.lastName}, {p.firstName}</option>
        ))}
      </select>
      <p className="mt-3"><button type="button" className={todayButtonPrimary} onClick={rehire} data-testid="today-rehire">Rehire</button></p>
      <p className="mt-3 text-xs text-muted-foreground">The list is read here as the inactive employees; what Rehire resets today lives in a stored procedure and is still to be confirmed.</p>
    </TodayCard>
  );
};

// ---- 5. Trigger Day 1 Alerts -----------------------------------------------------------------

const Day1 = () => {
  const state = useDomain();
  const [message, setMessage] = useState<string | null>(null);
  const schedules = todaySchedules(state);
  const newHires = state.people.filter((p) => inOnboarding(state, p)).sort((a, b) => a.lastName.localeCompare(b.lastName));
  return (
    <TodayCard title="Trigger Day 1 Alerts" icon={<BellRing className="h-5 w-5" aria-hidden />}>
      {message && <p role="status" className="mb-3 rounded border border-border p-2 text-sm" data-testid="today-day1-message">{message}</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <p className={todayLabel}>Select Schedules:</p>
          <p className="text-xs text-muted-foreground">Select all that apply</p>
          <select multiple size={8} aria-label="Select Schedules" className={cn(todayInput, "mt-1 h-auto w-full")} data-testid="today-day1-schedules">
            {schedules.map((s) => (
              <option key={s.id}>{s.name}</option>
            ))}
          </select>
        </div>
        <div>
          <p className={todayLabel}>Select Employees:</p>
          <p className="text-xs text-muted-foreground">Select all that apply</p>
          <select multiple size={8} aria-label="Select Employees" className={cn(todayInput, "mt-1 h-auto w-full")} data-testid="today-day1-employees">
            {newHires.map((p) => (
              <option key={p.id}>{p.lastName}, {p.firstName}</option>
            ))}
          </select>
        </div>
      </div>
      <p className="mt-3 flex gap-2">
        <button
          type="button"
          className={todayButtonPrimary}
          onClick={() => setMessage("Nothing is stored in the prototype. In BarnVista today an administrator picks the new employees and their schedules here and creates their alerts by hand; if nobody does, a new hire has nothing assigned.")}
          data-testid="today-day1-create"
        >
          Create Alerts
        </button>
      </p>
      <p className="mt-3 text-xs text-muted-foreground">
        The employees listed are the people inside their first {state.settings.onboardingDays} days; the schedules are the ones on today's Schedules page. A sister page, Trigger Day 0 Start Date Alerts, is not
        rebuilt.
      </p>
    </TodayCard>
  );
};
