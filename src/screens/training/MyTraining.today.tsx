import { Fragment, useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bell, CalendarDays, GraduationCap, Mail, PenSquare } from "lucide-react";
import {
  assignmentsFor,
  signCurrentVersion,
  TODAY_ALERT_TYPES,
  todayActivityAlerts,
  todayTitle,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type Assignment,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLabel, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";
import { DocumentIcons, MarkAsReadControls, TestingHistoryPopup } from "./TodayParts";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

type Step = "alerts" | "protocol" | "testing";

/**
 * My training, Today (spec 4.1, D12). What Modernized shows as one list is
 * three screens in the current application, walked here with the step strip:
 *
 *   1. Activity Alerts       the employee's real to-do list: one grid whose
 *                            Action column changes with the alert type
 *   2. Protocol / Training   documents to "Mark As Read", grouped by category
 *   3. Training / Testing    the tests, listed separately, with Test History
 *
 * Labels, columns and their order follow the current screens. A training's
 * video is a small icon that opens another site; nothing tracks it.
 */
export const MyTrainingToday = () => {
  const [params] = useSearchParams();
  const to = useScreenTo();
  const requested = params.get("step");
  const step: Step = requested === "protocol" || requested === "testing" ? requested : "alerts";

  const steps = [
    { label: "Activity Alerts", to: to("/training") },
    { label: "Protocol / Training", to: to("/training?step=protocol") },
    { label: "Training / Testing", to: to("/training?step=testing") },
  ];

  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={steps}
        current={step === "alerts" ? 0 : step === "protocol" ? 1 : 2}
        note="Today an employee's training is spread over three screens: the alert, the document to mark as read, and the separate test."
      />
      {step === "alerts" ? <ActivityAlerts /> : step === "protocol" ? <ProtocolList /> : <TestingList />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Shared bits of today's list pages
// ---------------------------------------------------------------------------

const PAGE_SIZES = ["10", "20", "50", "100", "All"];

/** The "Items per page" row the current lists carry above and below the grid. */
const ItemsPerPage = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <label className="flex items-center gap-2 text-sm">
    Items per page:
    <select value={value} onChange={(e) => onChange(e.target.value)} className={todayInput}>
      {PAGE_SIZES.map((n) => (
        <option key={n}>{n}</option>
      ))}
    </select>
  </label>
);

const Filters = ({ children, onFilter, onClear }: { children: ReactNode; onFilter: () => void; onClear: () => void }) => (
  <fieldset className="mb-4 rounded border border-border p-3">
    <legend className="px-1 text-sm font-semibold">Filters</legend>
    <div className="flex flex-wrap items-end gap-3">
      {children}
      <button type="button" className={todayButtonPrimary} onClick={onFilter}>Filter</button>
      <button type="button" className={todayButton} onClick={onClear}>Clear</button>
    </div>
  </fieldset>
);

const FilterField = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="flex flex-col gap-1">
    <span className={todayLabel}>{label}</span>
    {children}
  </label>
);

// ---------------------------------------------------------------------------
// 1. Activity Alerts
// ---------------------------------------------------------------------------

const ActivityAlerts = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const [statusDraft, setStatusDraft] = useState("Open");
  const [status, setStatus] = useState("Open");
  const [pageSize, setPageSize] = useState("20");

  const now = Date.now();
  const all = todayActivityAlerts(state, person);
  const filtered = status === "Past Due" ? all.filter((r) => r.pastDueDate && new Date(r.pastDueDate).getTime() < now) : all;
  const rows = pageSize === "All" ? filtered : filtered.slice(0, Number(pageSize));

  return (
    <TodayCard title="Activity Alerts" icon={<Bell className="h-5 w-5" aria-hidden />}>
      <Filters
        onFilter={() => setStatus(statusDraft)}
        onClear={() => {
          setStatusDraft("Open");
          setStatus("Open");
        }}
      >
        <FilterField label="Status Filter">
          {/* TBC: real option list (the Status Filter values are filled from the database) */}
          <select value={statusDraft} onChange={(e) => setStatusDraft(e.target.value)} className={cn(todayInput, "min-w-40")}>
            <option>Open</option>
            <option>Past Due</option>
          </select>
        </FilterField>
      </Filters>

      <div className="mb-2">
        <ItemsPerPage value={pageSize} onChange={setPageSize} />
      </div>
      <table className={todayTable}>
        <thead>
          <tr>
            <th className={todayTh}>Action</th>
            <th className={todayTh}>Alert Type</th>
            <th className={todayTh}>Alert</th>
            <th className={todayTh}>Alert Date</th>
            <th className={todayTh}>Past Due Date</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={5}>There are no Activity Alerts.</td>
            </tr>
          )}
          {rows.map((row) => (
            <tr key={row.key} className="hover:bg-muted">
              <td className={todayTd}>
                {row.type === "protocol" && (
                  <div className="flex items-start gap-3">
                    <DocumentIcons title={todayTitle(row.training)} />
                    <MarkAsReadControls state={state} person={person} training={row.training} assignment={row.assignment} />
                  </div>
                )}
                {row.type === "testing" && (
                  <Link to={to(`/training/${row.training.id}`)} className={cn(todayLink, "inline-flex items-center gap-1.5 whitespace-nowrap")}>
                    <PenSquare className="h-4 w-4" aria-hidden />
                    Take Test
                  </Link>
                )}
                {row.type === "document" && (
                  <div className="flex items-start gap-3">
                    <DocumentIcons title={row.sop.title} video={false} />
                    <button type="button" className={todayButton} onClick={() => updateDomain((s) => signCurrentVersion(s, row.sop.id, person.id))}>
                      Mark As Read
                    </button>
                  </div>
                )}
              </td>
              <td className={cn(todayTd, "whitespace-nowrap")}>{row.type === "testing" ? TODAY_ALERT_TYPES.testing : TODAY_ALERT_TYPES.protocol}</td>
              <td className={todayTd}>{row.type === "document" ? row.sop.title : todayTitle(row.training)}</td>
              <td className={todayTd}>{formatDateToday(row.alertDate)}</td>
              <td className={todayTd}>{row.pastDueDate ? formatDateToday(row.pastDueDate) : ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2">
        <ItemsPerPage value={pageSize} onChange={setPageSize} />
      </div>
    </TodayCard>
  );
};

// ---------------------------------------------------------------------------
// 2. Protocol / Training
// ---------------------------------------------------------------------------

type Row = { assignment: Assignment; training: Training };

const useMyRows = (): Row[] => {
  const state = useDomain();
  const person = useCurrentPerson();
  return assignmentsFor(state, person.id).flatMap((assignment) => {
    const training = state.trainings.find((t) => t.id === assignment.trainingId);
    return training ? [{ assignment, training }] : [];
  });
};

const ProtocolList = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const all = useMyRows();
  const blank = { subCategory: "", category: "", keyword: "" };
  const [draft, setDraft] = useState(blank);
  const [filter, setFilter] = useState(blank);

  const categories = [...new Set(all.map((r) => r.training.category))].sort();
  const subCategories = [...new Set(all.map((r) => r.training.subCategory))].sort();
  const keyword = filter.keyword.trim().toLowerCase();
  const rows = all.filter(
    ({ training }) =>
      (!filter.category || training.category === filter.category) &&
      (!filter.subCategory || training.subCategory === filter.subCategory) &&
      (!keyword || `${training.title.en} ${training.description.en}`.toLowerCase().includes(keyword)),
  );
  const shownCategories = categories.filter((c) => rows.some((r) => r.training.category === c));
  const canAdmin = person.role === "admin";

  return (
    <TodayCard title="Protocol / Training" icon={<PenSquare className="h-5 w-5" aria-hidden />}>
      {canAdmin && (
        <div className="mb-3 flex flex-wrap gap-2">
          <Link to={to("/training/new")} className={todayButtonPrimary}>Add New Protocol/Training</Link>
          <Link to={to(outside("Manage Category/SubCategory"))} className={todayButton}>Manage Category/SubCategory</Link>
        </div>
      )}

      <Filters
        onFilter={() => setFilter(draft)}
        onClear={() => {
          setDraft(blank);
          setFilter(blank);
        }}
      >
        <FilterField label="Sub-Category Filter">
          <select value={draft.subCategory} onChange={(e) => setDraft({ ...draft, subCategory: e.target.value })} className={cn(todayInput, "min-w-40")}>
            <option value="">All</option>
            {subCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Category Filter">
          <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} className={cn(todayInput, "min-w-40")}>
            <option value="">All</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </FilterField>
        <FilterField label="Keyword Filter">
          <input type="text" value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} className={cn(todayInput, "w-48")} />
        </FilterField>
      </Filters>

      <table className={todayTable}>
        <thead>
          <tr>
            <th className={todayTh}>Title</th>
            <th className={todayTh}>Read</th>
            <th className={todayTh}>Sub Category</th>
            <th className={todayTh}>Assignment Date</th>
            <th className={todayTh}>Description</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={6}>There are no Protocol / Training items.</td>
            </tr>
          )}
          {shownCategories.map((category) => (
            <Fragment key={category}>
              <tr>
                <th colSpan={6} className="border-b border-border bg-muted px-3 py-2 text-left text-sm font-semibold">{category}</th>
              </tr>
              {rows
                .filter((r) => r.training.category === category)
                .map(({ assignment, training }) => (
                  <tr key={assignment.id} className="hover:bg-muted">
                    <td className={cn(todayTd, "whitespace-nowrap")}>{todayTitle(training)}</td>
                    <td className={todayTd}>
                      {assignment.readAt ? (
                        <span className="whitespace-nowrap">Read {formatDateToday(assignment.readAt)}</span>
                      ) : (
                        <MarkAsReadControls state={state} person={person} training={training} assignment={assignment} />
                      )}
                    </td>
                    <td className={cn(todayTd, "whitespace-nowrap")}>{training.subCategory}</td>
                    <td className={todayTd}>{formatDateToday(assignment.assignedAt)}</td>
                    <td className={todayTd}>{training.description.en}</td>
                    <td className={cn(todayTd, "whitespace-nowrap")}>
                      <span className="inline-flex items-center gap-2">
                        <DocumentIcons title={todayTitle(training)} />
                        <Link to={to(outside("Email Document"))} aria-label={`Email document: ${todayTitle(training)}`} title="Email Document" className={cn(todayLink, "inline-block")}>
                          <Mail className="h-4 w-4" aria-hidden />
                        </Link>
                      </span>
                    </td>
                  </tr>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </TodayCard>
  );
};

// ---------------------------------------------------------------------------
// 3. Training / Testing
// ---------------------------------------------------------------------------

const TestingList = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const all = useMyRows().filter((r) => r.training.endTest);
  const [draft, setDraft] = useState("");
  const [subCategory, setSubCategory] = useState("");
  const [history, setHistory] = useState<Row | null>(null);

  const subCategories = [...new Set(all.map((r) => r.training.subCategory))].sort();
  const rows = all.filter((r) => !subCategory || r.training.subCategory === subCategory);
  // The pop-up reads the live record, so an attempt made in another tab shows.
  const historyRow = history ? all.find((r) => r.assignment.id === history.assignment.id) ?? history : null;

  return (
    <TodayCard title="Training / Testing" icon={<GraduationCap className="h-5 w-5" aria-hidden />}>
      <Filters
        onFilter={() => setSubCategory(draft)}
        onClear={() => {
          setDraft("");
          setSubCategory("");
        }}
      >
        <FilterField label="Sub-Category Filter">
          <select value={draft} onChange={(e) => setDraft(e.target.value)} className={cn(todayInput, "min-w-40")}>
            <option value="">All</option>
            {subCategories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </FilterField>
      </Filters>

      <table className={todayTable}>
        <thead>
          <tr>
            <th className={todayTh}>Title</th>
            <th className={todayTh}>Test History</th>
            <th className={todayTh}>Sub Category</th>
            <th className={todayTh}>Assignment Date</th>
            <th className={todayTh}>Description</th>
            <th className={todayTh}>Documents</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={7}>There are no tests.</td>
            </tr>
          )}
          {rows.map((row) => {
            const { assignment, training } = row;
            const open = assignment.progress !== "completed";
            return (
              <tr key={assignment.id} className="hover:bg-muted">
                <td className={cn(todayTd, "whitespace-nowrap")}>{todayTitle(training)}</td>
                <td className={todayTd}>
                  <button type="button" onClick={() => setHistory(row)} aria-label={`Test history: ${todayTitle(training)}`} title="Test History" className={cn(todayLink, "inline-flex items-center gap-1")}>
                    <CalendarDays className="h-4 w-4" aria-hidden />
                    {assignment.attempts.length > 0 && <span className="tabular-nums">({assignment.attempts.length})</span>}
                  </button>
                </td>
                <td className={cn(todayTd, "whitespace-nowrap")}>{training.subCategory}</td>
                <td className={todayTd}>{formatDateToday(assignment.assignedAt)}</td>
                <td className={todayTd}>{training.description.en}</td>
                <td className={todayTd}>
                  <DocumentIcons title={todayTitle(training)} />
                </td>
                <td className={cn(todayTd, "whitespace-nowrap")}>
                  {open && (
                    <Link to={to(`/training/${training.id}`)} className={cn(todayLink, "inline-flex items-center gap-1.5")}>
                      <PenSquare className="h-4 w-4" aria-hidden />
                      Take Test
                    </Link>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {historyRow && (
        <TestingHistoryPopup state={state} person={person} training={historyRow.training} assignment={historyRow.assignment} onClose={() => setHistory(null)} />
      )}
    </TodayCard>
  );
};
