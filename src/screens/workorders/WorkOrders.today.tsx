import { useState, type ReactNode } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ClipboardList, PenSquare, Printer } from "lucide-react";
import {
  COMPLETED_STATUS,
  REPAIR_TYPES,
  WORK_ORDER_STATUSES,
  WO_TYPES,
  ageInDays,
  createWorkOrder,
  daysPastDue,
  fullName,
  isCompleted,
  isPastDue,
  maintenancePeople,
  personById,
  setWorkOrderStatus,
  siteById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  useSession,
  type WorkOrder,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import {
  TodayCard,
  TodayPopup,
  TodayStepStrip,
  todayButton,
  todayButtonPrimary,
  todayInput,
  todayLabel,
  todayLink,
  todayTable,
  todayTd,
  todayTh,
} from "@/today/TodayUi";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

type Step = "list" | "grid" | "add";

/**
 * Work orders, Today (spec 4.4, D12): the three places a work order lives in
 * the current application, walked with the step strip.
 *
 *   1. Work Orders        the list for the "Current Site", with its twelve
 *                         filters; completed work orders stay in it
 *   2. Work Order Grid    the grid edit page, with the buttons seen on the
 *                         recording of the live application (2026-12-11)
 *   3. Add work order     today's form, field for field
 *
 * No approval step exists today: a work order is created and is Pending. The
 * records are the same ones the Modernized side shows; setting a status to
 * Completed here archives the work order there.
 */
export const WorkOrdersToday = () => {
  const [params] = useSearchParams();
  const to = useScreenTo();
  const requested = params.get("step");
  const step: Step = params.get("add") === "1" || requested === "add" ? "add" : requested === "grid" ? "grid" : "list";

  const steps = [
    { label: "Work Orders", to: to("/work-orders") },
    { label: "Work Order Grid", to: to("/work-orders?step=grid") },
    { label: "Add work order", to: to("/work-orders?step=add") },
  ];

  return (
    <div className="min-w-[1280px]">
      <TodayStepStrip
        steps={steps}
        current={step === "list" ? 0 : step === "grid" ? 1 : 2}
        note="Today a work order is created and tracked across these three pages. There is no review or approval step, and a completed work order stays in the list until someone filters it out."
      />
      {step === "list" ? <WorkOrderList /> : step === "grid" ? <WorkOrderGrid /> : <AddWorkOrder />}
    </div>
  );
};

const FilterField = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1">
    <span className={todayLabel}>{label}</span>
    {children}
  </label>
);

const PAGE_SIZES = ["10", "20", "50", "100", "All"];

// TBC: real option list (the Date Type choices on the Work Orders filter)
const DATE_TYPES = ["Create Date", "Deadline Date", "Estimated Completion Date", "Last Updated"];
const PRIORITY_FILTERS = ["All", "Emergency", "Past Due", "From Audit NIC"];

interface ListFilters {
  statuses: string[];
  priority: string;
  woType: string;
  repairType: string;
  number: string;
  vendor: string;
  keyword: string;
  dateType: string;
  start: string;
  end: string;
  unacknowledged: boolean;
  mine: boolean;
}

const NO_FILTERS: ListFilters = {
  statuses: [...WORK_ORDER_STATUSES], priority: "All", woType: "", repairType: "", number: "", vendor: "", keyword: "",
  dateType: DATE_TYPES[0], start: "", end: "", unacknowledged: false, mine: false,
};

// ---------------------------------------------------------------------------
// 1. Work Orders (the list)
// ---------------------------------------------------------------------------

const WorkOrderList = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const { todaySiteId } = useSession();
  const to = useScreenTo();
  const [draft, setDraft] = useState<ListFilters>(NO_FILTERS);
  const [filters, setFilters] = useState<ListFilters>(NO_FILTERS);
  const [pageSize, setPageSize] = useState("20");
  const [editing, setEditing] = useState<WorkOrder | null>(null);

  const site = siteById(state, todaySiteId) ?? state.sites[0];
  const dateOf = (w: WorkOrder) =>
    filters.dateType === "Deadline Date" ? w.deadlineDate
      : filters.dateType === "Estimated Completion Date" ? w.estimatedCompletionDate ?? ""
      : filters.dateType === "Last Updated" ? w.lastUpdated
      : w.createdAt;
  const rows = state.workOrders
    .filter((w) => w.siteId === site.id)
    .filter((w) => filters.statuses.includes(w.status))
    .filter((w) => filters.priority === "All" || (filters.priority === "Emergency" ? w.priority === "Emergency" : filters.priority === "Past Due" ? isPastDue(w) : w.fromAudit))
    .filter((w) => !filters.woType || w.woType === filters.woType)
    .filter((w) => !filters.repairType || w.repairType === filters.repairType)
    .filter((w) => !filters.number || w.number.includes(filters.number.trim()))
    .filter((w) => !filters.keyword || `${w.issue} ${w.asset} ${w.area}`.toLowerCase().includes(filters.keyword.trim().toLowerCase()))
    .filter((w) => !filters.vendor)
    .filter((w) => (!filters.start || dateOf(w).slice(0, 10) >= filters.start) && (!filters.end || dateOf(w).slice(0, 10) <= filters.end))
    .filter((w) => !filters.unacknowledged || state.alerts.some((a) => a.workOrderId === w.id && a.recipientId === person.id && !a.acknowledgedAt))
    .filter((w) => !filters.mine || w.assignedToId === person.id)
    .sort((a, b) => b.number.localeCompare(a.number));
  const shown = pageSize === "All" ? rows : rows.slice(0, Number(pageSize));
  const set = <K extends keyof ListFilters>(key: K, value: ListFilters[K]) => setDraft((d) => ({ ...d, [key]: value }));

  return (
    <TodayCard title={<>Work Orders <span className="font-normal">{site.name}</span></>} icon={<ClipboardList className="h-5 w-5" aria-hidden />}>
      <div className="mb-3 flex flex-wrap gap-2">
        <Link to={to("/work-orders?step=add")} className={todayButtonPrimary}>Add New WO</Link>
        <Link to={to("/work-orders?step=grid")} className={todayButton}>Work Orders Grid</Link>
        <Link to={to(outside("Express WO"))} className={todayButton}>Express WO</Link>
      </div>

      <fieldset className="mb-4 rounded border border-border p-3" data-testid="today-wo-filters">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="grid grid-cols-4 gap-3">
          <FilterField label="Status">
            <select
              multiple
              size={3}
              value={draft.statuses}
              onChange={(e) => set("statuses", [...e.target.selectedOptions].map((o) => o.value))}
              className={cn(todayInput, "h-auto py-1")}
            >
              {WORK_ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </FilterField>
          <FilterField label="Priority">
            <select value={draft.priority} onChange={(e) => set("priority", e.target.value)} className={todayInput}>
              {PRIORITY_FILTERS.map((p) => <option key={p}>{p}</option>)}
            </select>
          </FilterField>
          <FilterField label="WO Type">
            <select value={draft.woType} onChange={(e) => set("woType", e.target.value)} className={todayInput}>
              <option value="">All</option>
              {WO_TYPES.map((w) => <option key={w}>{w}</option>)}
            </select>
          </FilterField>
          <FilterField label="Repair Type">
            <select value={draft.repairType} onChange={(e) => set("repairType", e.target.value)} className={todayInput}>
              <option value="">All</option>
              {REPAIR_TYPES.map((r) => <option key={r}>{r}</option>)}
            </select>
          </FilterField>
          <FilterField label="WO#">
            <input value={draft.number} onChange={(e) => set("number", e.target.value)} className={todayInput} />
          </FilterField>
          <FilterField label="Vendor">
            <select value={draft.vendor} onChange={(e) => set("vendor", e.target.value)} className={todayInput}>
              <option value="">All</option>
              <option>Vendor A</option>
              <option>Vendor B</option>
            </select>
          </FilterField>
          <FilterField label="Keyword">
            <input value={draft.keyword} onChange={(e) => set("keyword", e.target.value)} className={todayInput} />
          </FilterField>
          <FilterField label="Date Type">
            <select value={draft.dateType} onChange={(e) => set("dateType", e.target.value)} className={todayInput}>
              {DATE_TYPES.map((d) => <option key={d}>{d}</option>)}
            </select>
          </FilterField>
          <FilterField label="Start Date">
            <input type="date" value={draft.start} onChange={(e) => set("start", e.target.value)} className={todayInput} />
          </FilterField>
          <FilterField label="End Date">
            <input type="date" value={draft.end} onChange={(e) => set("end", e.target.value)} className={todayInput} />
          </FilterField>
          <label className="col-span-2 flex items-center gap-2 self-end text-sm">
            <input type="checkbox" checked={draft.unacknowledged} onChange={(e) => set("unacknowledged", e.target.checked)} />
            WOs that I have an unacknowledged alert for
          </label>
          <label className="col-span-2 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={draft.mine} onChange={(e) => set("mine", e.target.checked)} />
            Show only my tasks
          </label>
          <div className="col-span-2 flex justify-end gap-2">
            <button type="button" className={todayButtonPrimary} onClick={() => setFilters(draft)}>Filter</button>
            <button type="button" className={todayButton} onClick={() => { setDraft(NO_FILTERS); setFilters(NO_FILTERS); }}>Clear</button>
          </div>
        </div>
      </fieldset>

      <label className="mb-2 flex items-center gap-2 text-sm">
        Items per page:
        <select value={pageSize} onChange={(e) => setPageSize(e.target.value)} className={todayInput}>
          {PAGE_SIZES.map((n) => <option key={n}>{n}</option>)}
        </select>
        <span className="ml-auto text-muted-foreground" data-testid="today-wo-count">{rows.length} work orders ({rows.filter(isCompleted).length} completed)</span>
      </label>

      <table className={todayTable} data-testid="today-wo-table">
        <thead>
          <tr>
            <th className={todayTh}>Work Order</th>
            <th className={todayTh}>Actions</th>
            <th className={todayTh}>Issue</th>
            <th className={todayTh}>Type / Status</th>
            <th className={todayTh}>Deadline Date</th>
            <th className={todayTh}>Estimated Completion Date</th>
            <th className={todayTh}>Last Updated</th>
            <th className={todayTh}>Assigned To</th>
            <th className={todayTh}>Days Past Due</th>
            <th className={todayTh}>Age (days)</th>
          </tr>
        </thead>
        <tbody>
          {shown.length === 0 && (
            <tr><td colSpan={10} className={todayTd}>There were no WOs found.</td></tr>
          )}
          {shown.map((w) => {
            const assignee = personById(state, w.assignedToId);
            return (
              <tr key={w.id} className="hover:bg-muted" data-number={w.number} data-status={w.status}>
                <td className={cn(todayTd, "whitespace-nowrap")}>
                  <button type="button" onClick={() => setEditing(w)} className={todayLink}>{w.number}</button>
                  {w.priority === "Emergency" && <span className="ml-1 rounded bg-destructive px-1 text-xs text-white">Emergency</span>}
                </td>
                <td className={cn(todayTd, "whitespace-nowrap")}>
                  <button type="button" onClick={() => setEditing(w)} aria-label={`Edit work order ${w.number}`} className={cn(todayLink, "mr-2 inline-block")}>
                    <PenSquare className="h-4 w-4" aria-hidden />
                  </button>
                  <Link to={to(outside("Print Work Order"))} aria-label="Print" className={cn(todayLink, "inline-block")}>
                    <Printer className="h-4 w-4" aria-hidden />
                  </Link>
                </td>
                <td className={cn(todayTd, "min-w-[220px]")}>{w.issue}<br /><span className="text-muted-foreground">{w.area} - {w.asset}</span></td>
                <td className={cn(todayTd, "whitespace-nowrap")}>{w.woType}<br />{w.status}</td>
                <td className={todayTd}>{formatDateToday(w.deadlineDate)}</td>
                <td className={todayTd}>{w.estimatedCompletionDate ? formatDateToday(w.estimatedCompletionDate) : ""}</td>
                <td className={todayTd}>{formatDateToday(w.lastUpdated)}</td>
                <td className={todayTd}>{assignee ? fullName(assignee) : ""}</td>
                <td className={cn(todayTd, daysPastDue(w) > 0 && "bg-warning/25")}>{daysPastDue(w)}</td>
                <td className={todayTd}>{ageInDays(w)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {editing && <EditPopup workOrder={state.workOrders.find((w) => w.id === editing.id) ?? editing} onClose={() => setEditing(null)} />}
    </TodayCard>
  );
};

/** A small stand-in for today's full edit page (the largest page in the application): status, estimate and comments only. */
const EditPopup = ({ workOrder: wo, onClose }: { workOrder: WorkOrder; onClose: () => void }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const [status, setStatus] = useState(wo.status);
  const [comments, setComments] = useState("");
  const update = () => {
    updateDomain((s) => setWorkOrderStatus(s, wo.id, status, person, comments.trim()));
    onClose();
  };
  return (
    <TodayPopup title={`Edit Work Order #${wo.number}`} onClose={onClose} wide>
      <p className="mb-3">{wo.issue} ({siteById(state, wo.siteId)?.name}, {wo.area})</p>
      <div className="grid grid-cols-2 gap-3">
        <FilterField label="Status">
          <select value={status} onChange={(e) => setStatus(e.target.value)} className={todayInput} data-testid="today-edit-status">
            {WORK_ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </FilterField>
        <FilterField label="Estimated Completion Date">
          <input type="date" defaultValue={wo.estimatedCompletionDate?.slice(0, 10) ?? ""} className={todayInput} />
        </FilterField>
        <label className="col-span-2 flex flex-col gap-1">
          <span className={todayLabel}>Comments</span>
          <textarea value={comments} onChange={(e) => setComments(e.target.value)} rows={3} className={cn(todayInput, "h-auto py-1")} />
        </label>
      </div>
      <p className="mt-3 font-semibold">Status History</p>
      <table className="mt-1 w-full border-collapse text-sm">
        <tbody>
          {wo.statusHistory.map((h, i) => (
            <tr key={`${h.at}-${i}`}>
              <td className={todayTd}>{formatDateToday(h.at)}</td>
              <td className={todayTd}>{h.status}</td>
              <td className={todayTd}>{personById(state, h.byId) ? fullName(personById(state, h.byId)!) : "System"}</td>
              <td className={todayTd}>{h.comments}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        Today's full edit page also carries labor, parts, equipment, trip charges and invoicing. Those are outside the request and are not rebuilt here.
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" className={todayButtonPrimary} onClick={update} data-testid="today-edit-update">Update Work Order</button>
        <button type="button" className={todayButton} onClick={onClose}>Cancel</button>
      </div>
      {status === COMPLETED_STATUS && wo.status !== COMPLETED_STATUS && (
        <p className="mt-2 text-xs text-muted-foreground">Today the completed work order stays in the list. (On the Modernized side it moves to Archived.)</p>
      )}
    </TodayPopup>
  );
};

// ---------------------------------------------------------------------------
// 2. Work Order Grid
// ---------------------------------------------------------------------------

const WorkOrderGrid = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const { todaySiteId } = useSession();
  const to = useScreenTo();
  const [statusDraft, setStatusDraft] = useState("Open");
  const [status, setStatus] = useState("Open");
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [emailIds, setEmailIds] = useState<string[]>([]);
  const [ackAll, setAckAll] = useState(false);
  const [message, setMessage] = useState("");

  const site = siteById(state, todaySiteId) ?? state.sites[0];
  const rows = state.workOrders.filter((w) => w.siteId === site.id && (status === "All" || w.status === status)).sort((a, b) => b.number.localeCompare(a.number));
  const edited = Object.entries(edits).filter(([id, s]) => state.workOrders.find((w) => w.id === id)?.status !== s);

  const update = () => {
    updateDomain((s) => edited.reduce((next, [id, newStatus]) => setWorkOrderStatus(next, id, newStatus, person, "Updated from the grid."), s));
    setMessage(`${edited.length} work order${edited.length === 1 ? "" : "s"} updated.`);
    setEdits({});
  };

  return (
    <TodayCard title="Work Order Grid Edit" icon={<ClipboardList className="h-5 w-5" aria-hidden />}>
      <fieldset className="mb-3 rounded border border-border p-3">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3">
          <FilterField label="Site">
            <select disabled value={site.id} className={todayInput}><option value={site.id}>{site.name}</option></select>
          </FilterField>
          <FilterField label="Status">
            <select value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)} className={todayInput} data-testid="today-grid-status">
              <option>All</option>
              {WORK_ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
          </FilterField>
          <button type="button" className={todayButtonPrimary} onClick={() => { setStatus(statusDraft); setEdits({}); setMessage(""); }}>Filter</button>
          <button type="button" className={todayButton} onClick={() => { setStatusDraft("Open"); setStatus("Open"); }}>Clear</button>
        </div>
      </fieldset>

      <div className="mb-3 flex flex-wrap gap-2">
        <Link to={to(outside("Work Orders Report"))} className={todayButton}>View Work Orders Report</Link>
        <button type="button" className={todayButtonPrimary} onClick={update} disabled={edited.length === 0} data-testid="today-grid-update">Update Edited Work Orders</button>
        <button type="button" className={todayButton} onClick={() => setEmailIds(rows.map((w) => w.id))}>Select All For Email</button>
        <button type="button" className={todayButton} onClick={() => setMessage(`Today this emails the ${emailIds.length} selected work orders to you as a list. No email is sent from the prototype.`)}>Email List to Me</button>
        <button type="button" className={todayButton} onClick={() => setAckAll(true)}>Check All Acknowledge Alerts</button>
      </div>
      {message && <p role="status" className="mb-3 text-sm font-semibold" data-testid="today-grid-message">{message}</p>}

      {rows.length === 0 ? (
        <p className="text-sm" data-testid="today-grid-empty">There were no WOs found.</p>
      ) : (
        <table className={todayTable} data-testid="today-grid-table">
          <thead>
            <tr>
              <th className={todayTh}>Email</th>
              <th className={todayTh}>Work Order</th>
              <th className={todayTh}>Issue</th>
              <th className={todayTh}>WO Type</th>
              <th className={todayTh}>Status</th>
              <th className={todayTh}>Deadline Date</th>
              <th className={todayTh}>Estimated Completion Date</th>
              <th className={todayTh}>Assigned To</th>
              <th className={todayTh}>Comments</th>
              <th className={todayTh}>Acknowledge Alerts</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((w) => {
              const assignee = personById(state, w.assignedToId);
              return (
                <tr key={w.id} className="hover:bg-muted" data-number={w.number}>
                  <td className={todayTd}>
                    <input type="checkbox" aria-label={`Email work order ${w.number}`} checked={emailIds.includes(w.id)} onChange={(e) => setEmailIds((ids) => (e.target.checked ? [...ids, w.id] : ids.filter((i) => i !== w.id)))} />
                  </td>
                  <td className={todayTd}>{w.number}</td>
                  <td className={todayTd}>{w.issue}</td>
                  <td className={todayTd}>{w.woType}</td>
                  <td className={todayTd}>
                    <select aria-label={`Status of work order ${w.number}`} value={edits[w.id] ?? w.status} onChange={(e) => setEdits((x) => ({ ...x, [w.id]: e.target.value }))} className={todayInput}>
                      {WORK_ORDER_STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className={todayTd}>{formatDateToday(w.deadlineDate)}</td>
                  <td className={todayTd}><input type="date" defaultValue={w.estimatedCompletionDate?.slice(0, 10) ?? ""} aria-label="Estimated Completion Date" className={todayInput} /></td>
                  <td className={todayTd}>{assignee ? fullName(assignee) : ""}</td>
                  <td className={todayTd}><input aria-label="Comments" className={cn(todayInput, "w-40")} /></td>
                  <td className={todayTd}><input type="checkbox" aria-label="Acknowledge alerts" checked={ackAll} onChange={(e) => setAckAll(e.target.checked)} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <p className="mt-3 text-xs text-muted-foreground">
        The buttons and the empty-grid message are as seen on the recording of the live application (2026-12-11), where the grid was empty. The columns are the prototype's reading of the page and still need a check against the live screen.
      </p>
    </TodayCard>
  );
};

// ---------------------------------------------------------------------------
// 3. Add work order
// ---------------------------------------------------------------------------

const FormRow = ({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) => (
  <div className="grid grid-cols-[220px_1fr] items-start gap-3 border-b border-border py-2">
    <span className={cn(todayLabel, "pt-1.5")}>{label}{required && <span className="text-destructive"> *</span>}</span>
    <div>{children}</div>
  </div>
);

const AddWorkOrder = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const { todaySiteId } = useSession();
  const to = useScreenTo();
  const navigate = useNavigate();
  const site = siteById(state, todaySiteId) ?? state.sites[0];
  const areas = site.locations.flatMap((l) => l.areas.map((a) => ({ location: l.name, area: a.name })));
  const employees = state.people.filter((p) => p.siteId === site.id && p.status === "active");
  const managers = state.people.filter((p) => p.role !== "employee" && p.status === "active");
  const maintenance = maintenancePeople(state);

  const [area, setArea] = useState("");
  const [asset, setAsset] = useState("");
  const [woType, setWoType] = useState("");
  const [repairType, setRepairType] = useState("");
  const [issue, setIssue] = useState("");
  const [priority, setPriority] = useState<"Emergency" | "Deadline">("Deadline");
  const [deadline, setDeadline] = useState("");
  const [assignedKind, setAssignedKind] = useState("Internal");
  const [instructions, setInstructions] = useState("");
  const [follow, setFollow] = useState("No");
  const [failed, setFailed] = useState<string[]>([]);

  const save = () => {
    const missing = [!area && "Area", !woType && "WO Type", !repairType && "Repair Type", !issue.trim() && "Issue", !deadline && "Deadline Date"].filter(Boolean) as string[];
    setFailed(missing);
    if (missing.length) return;
    const [location, areaName] = area.split("|");
    updateDomain((s) =>
      createWorkOrder(s, {
        siteId: site.id, location, area: areaName, asset: asset || "Not listed", issue: issue.trim(), woType, repairType, priority,
        deadlineDate: new Date(`${deadline}T17:00:00`).toISOString(), specialInstructions: instructions.trim() || undefined,
      }, person).state,
    );
    navigate(to("/work-orders"));
  };

  return (
    <TodayCard title={<>Add Work Order <span className="font-normal">{site.name}</span></>} icon={<ClipboardList className="h-5 w-5" aria-hidden />}>
      {failed.length > 0 && (
        <div role="alert" className="mb-3 rounded border border-destructive bg-destructive/10 p-3 text-sm" data-testid="today-add-error">
          <p className="font-semibold">Submittal failed</p>
          <p>Required Items: {failed.join(", ")}</p>
        </div>
      )}
      <div className="max-w-4xl" data-testid="today-add-form">
        <FormRow label="Area" required>
          <select value={area} onChange={(e) => setArea(e.target.value)} className={todayInput} data-testid="today-add-area">
            <option value="">-- Select --</option>
            {areas.map((a) => <option key={`${a.location}|${a.area}`} value={`${a.location}|${a.area}`}>{a.location} - {a.area}</option>)}
          </select>
        </FormRow>
        <FormRow label="Asset">
          <select value={asset} onChange={(e) => setAsset(e.target.value)} className={todayInput}>
            <option value="">-- Select --</option>
            {site.readings.map((r) => <option key={r.asset}>{r.asset}</option>)}
          </select>
        </FormRow>
        <FormRow label="Responsible Party">
          <select className={todayInput} defaultValue={person.id}>
            {employees.concat(employees.some((p) => p.id === person.id) ? [] : [person]).map((p) => <option key={p.id} value={p.id}>{fullName(p)}</option>)}
          </select>
        </FormRow>
        <FormRow label="Manager">
          <select className={todayInput} defaultValue="">
            <option value="">-- Select --</option>
            {managers.map((p) => <option key={p.id} value={p.id}>{fullName(p)}</option>)}
          </select>
        </FormRow>
        <FormRow label="WO Type" required>
          <select value={woType} onChange={(e) => setWoType(e.target.value)} className={todayInput} data-testid="today-add-wotype">
            <option value="">-- Select --</option>
            {WO_TYPES.map((w) => <option key={w}>{w}</option>)}
          </select>
        </FormRow>
        <FormRow label="Repair Type" required>
          <select value={repairType} onChange={(e) => setRepairType(e.target.value)} className={todayInput} data-testid="today-add-repair">
            <option value="">-- Select --</option>
            {REPAIR_TYPES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </FormRow>
        <FormRow label="Issue" required>
          <textarea value={issue} onChange={(e) => setIssue(e.target.value)} rows={3} className={cn(todayInput, "h-auto w-full py-1")} data-testid="today-add-issue" />
        </FormRow>
        <FormRow label="Priority">
          <span className="flex gap-4 pt-1.5 text-sm">
            {(["Emergency", "Deadline"] as const).map((p) => (
              <label key={p} className="flex items-center gap-1.5">
                <input type="radio" name="today-priority" checked={priority === p} onChange={() => setPriority(p)} />
                {p}
              </label>
            ))}
          </span>
        </FormRow>
        <FormRow label="Deadline Date" required>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={todayInput} data-testid="today-add-deadline" />
        </FormRow>
        <FormRow label="Assigned To">
          <span className="flex flex-wrap items-center gap-3 text-sm">
            {["Internal", "Vendor"].map((k) => (
              <label key={k} className="flex items-center gap-1.5">
                <input type="radio" name="today-assigned" checked={assignedKind === k} onChange={() => setAssignedKind(k)} />
                {k}
              </label>
            ))}
            <select className={todayInput} defaultValue="" aria-label={assignedKind === "Internal" ? "Assigned To employee" : "Assigned To vendor"}>
              <option value="">-- Select --</option>
              {assignedKind === "Internal"
                ? maintenance.map((p) => <option key={p.id} value={p.id}>{fullName(p)}</option>)
                : ["Vendor A", "Vendor B"].map((v) => <option key={v}>{v}</option>)}
            </select>
          </span>
        </FormRow>
        <FormRow label="Special Instructions">
          <textarea value={instructions} onChange={(e) => setInstructions(e.target.value)} rows={2} className={cn(todayInput, "h-auto w-full py-1")} />
        </FormRow>
        <FormRow label="Invoice Status">
          <select className={todayInput} defaultValue="Invoice Not Required">
            <option>Invoice Not Required</option>
            <option>Invoice Required</option>
          </select>
        </FormRow>
        <FormRow label="Active">
          <select className={todayInput} defaultValue="Yes"><option>Yes</option><option>No</option></select>
        </FormRow>
        <FormRow label="Follow this Work Order?">
          <select value={follow} onChange={(e) => setFollow(e.target.value)} className={todayInput}><option>No</option><option>Yes</option></select>
        </FormRow>
        <FormRow label="Employees to Follow this Work Order">
          <select multiple size={4} className={cn(todayInput, "h-auto w-72 py-1")}>
            {employees.map((p) => <option key={p.id}>{fullName(p)}</option>)}
          </select>
        </FormRow>
        <FormRow label="Image File 1">
          <span className="flex flex-wrap gap-2"><input type="file" disabled className="text-sm" /><input placeholder="Image comment" aria-label="Image 1 comment" className={todayInput} /></span>
        </FormRow>
        <FormRow label="Image File 2">
          <span className="flex flex-wrap gap-2"><input type="file" disabled className="text-sm" /><input placeholder="Image comment" aria-label="Image 2 comment" className={todayInput} /></span>
        </FormRow>
      </div>
      <div className="mt-4 flex gap-2">
        <button type="button" className={todayButtonPrimary} onClick={save} data-testid="today-add-save">Save</button>
        <Link to={to("/work-orders")} className={todayButton}>Cancel</Link>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Saving creates the work order as Pending and sends the emails; nobody reviews or approves it first. Assigned To, Invoice Status, Active, the followers and the images are shown as today and are not stored by the prototype.
      </p>
    </TodayCard>
  );
};
