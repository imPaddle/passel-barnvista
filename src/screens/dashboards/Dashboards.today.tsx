import { useState, type ReactNode } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { BarChart3, FileBarChart, LayoutDashboard } from "lucide-react";
import {
  DIVISIONS,
  SITE_TYPES,
  adminDashboardRows,
  allReports,
  fullName,
  openTestsReport,
  siteById,
  todayTitle,
  useCurrentPerson,
  useDomain,
  visiblePeople,
  type AdminDashboardRow,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLabel, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

type Step = "admin" | "reports" | "opentests";

/**
 * Dashboards and reports, Today (spec 4.6, D12). What Modernized answers on
 * one screen is three places in the current application:
 *
 *   1. Admin Dashboard    two tables of counts by Division / Site; numbers
 *                         only, no people, no drill-down
 *   2. My Reports         the list of reports, each its own page
 *   3. Open Tests Report  the report that comes closest to "who has not
 *                         completed what": set the filters, Display Report,
 *                         then export
 *
 * Labels, columns and their order follow the discovery review (screen details
 * 2 and 12). None of the three was on the recording of the live application,
 * so the footnote under them still says "pending".
 */
export const DashboardsToday = () => {
  const [params] = useSearchParams();
  const to = useScreenTo();
  const requested = params.get("step");
  const step: Step = requested === "reports" || requested === "opentests" ? requested : "admin";

  const steps = [
    { label: "Admin Dashboard", to: to("/dashboards") },
    { label: "My Reports", to: to("/dashboards?step=reports") },
    { label: "Open Tests Report", to: to("/dashboards?step=opentests") },
  ];

  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={steps}
        current={step === "admin" ? 0 : step === "reports" ? 1 : 2}
        note="Today the dashboard is counts by site with no names behind them. To see who has not completed a training you leave it, pick a report from the list, set its filters, display it, and export it to work on the rows."
      />
      {step === "admin" ? <AdminDashboard /> : step === "reports" ? <MyReports /> : <OpenTestsReport />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 1. Admin Dashboard
// ---------------------------------------------------------------------------

const ADMIN_COLUMNS: { key: keyof AdminDashboardRow; label: string }[] = [
  { key: "pending", label: "Pending" },
  { key: "open", label: "Open" },
  { key: "completed", label: "Completed" },
  { key: "total", label: "Total" },
  { key: "emergency", label: "Emergency" },
  { key: "pastDue", label: "Past Due" },
  { key: "auditWo", label: "Audit WO" },
  { key: "auditsDueToday", label: "Audits Due Today" },
  { key: "auditsPastDue", label: "Past Due Audits" },
  { key: "alerts", label: "Alerts" },
  { key: "test", label: "Test" },
  { key: "pt", label: "P/T" },
];

const AdminTable = ({ caption, rows }: { caption: string; rows: AdminDashboardRow[] }) => (
  <div className="overflow-x-auto">
    <table className={cn(todayTable, "min-w-[1080px]")} aria-label={caption}>
      <thead>
        <tr>
          <th className={todayTh}>Division/Site</th>
          {ADMIN_COLUMNS.map((c) => (
            <th key={c.key} className={cn(todayTh, "text-right")}>{c.label}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.key} className={row.isDivision ? "bg-muted font-semibold" : undefined}>
            <td className={cn(todayTd, !row.isDivision && "pl-8")}>{row.name}</td>
            {ADMIN_COLUMNS.map((c) => (
              <td key={c.key} className={cn(todayTd, "text-right tabular-nums")}>{row[c.key] as number}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

const AdminDashboard = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  return (
    <div className="space-y-4">
      <TodayCard title="Admin Dashboard" icon={<LayoutDashboard className="h-5 w-5" aria-hidden />}>
        <p className="mb-3 text-sm">
          <Link to={to(outside("Work Orders Report"))} className={todayLink}>Work Orders Report</Link>
        </p>
        <h3 className="mb-2 text-base font-semibold">My Tasks</h3>
        <AdminTable caption="My Tasks" rows={adminDashboardRows(state, person, true)} />
      </TodayCard>
      <TodayCard title="Overview" icon={<BarChart3 className="h-5 w-5" aria-hidden />}>
        <AdminTable caption="Overview" rows={adminDashboardRows(state, person, false)} />
      </TodayCard>
    </div>
  );
};

// ---------------------------------------------------------------------------
// 2. My Reports
// ---------------------------------------------------------------------------

/** Report titles as they appear on screen today (discovery review, screen detail 12). */
const REPORT_GROUPS: { group: string; reports: string[] }[] = [
  {
    group: "Training",
    reports: [
      "Open Protocol/Training Report",
      "Completed Protocol/Training with Testing Report",
      "Employee Protocol/Training with Testing Report",
      "Open Tests Report",
      "Testing Scheduling Report",
      "Protocol/Training Scheduling Report",
      "Testing Questions Report",
      "Document Added Report",
    ],
  },
  {
    group: "Audits",
    reports: [
      "Audit Scoring",
      "Audit Completion",
      "Past Due Audits",
      "Audit Pass/Fail Standards",
      "Audit Target Dates",
      "Audit Results Email Report",
      "Owner Audit Standards Report",
      "Audit Standards Trending Report",
      "Audit Standard for an Asset (Site Specific)",
    ],
  },
  {
    group: "Work Orders",
    reports: [
      "All Sites Work Orders",
      "Work Order Grid Edit",
      "Work Orders from NIC Audit",
      "Work Order Invoice Required",
      "Asset Work Order Report",
      "Employee Work Order Allocation",
    ],
  },
  {
    group: "Assets",
    reports: ["Asset Report", "Asset Reading History (Site Specific)", "Multi-Site Asset Reading History", "Multi-Site Asset Reading Summary"],
  },
];


const MyReports = () => {
  const to = useScreenTo();
  const [note, setNote] = useState<string | null>(null);
  const fileNote = (action: string, report: string) =>
    setNote(`${action}: today this produces "${report}" as a file, using the filters last saved on the report's own page. The prototype does not produce the file.`);
  return (
    <TodayCard title="My Reports" icon={<FileBarChart className="h-5 w-5" aria-hidden />}>
      {note && (
        <p role="status" className="mb-3 rounded border border-border bg-muted px-3 py-2 text-sm">
          {note}
        </p>
      )}
      <div className="overflow-x-auto">
        <table className={todayTable} aria-label="My Reports">
          <thead>
            <tr>
              <th className={todayTh}>Report</th>
              <th className={todayTh}>Action</th>
              <th className={todayTh}>Export</th>
            </tr>
          </thead>
          <tbody>
            {REPORT_GROUPS.map((g) => (
              <ReportGroup key={g.group} group={g.group}>
                {g.reports.map((report) => {
                  const view = report === "Open Tests Report" ? to("/dashboards?step=opentests") : report === "Work Order Grid Edit" ? to("/work-orders?step=grid") : to(outside(report));
                  return (
                    <tr key={report}>
                      <td className={todayTd}>{report}</td>
                      <td className={cn(todayTd, "whitespace-nowrap")}>
                        <Link to={view} className={todayLink}>Edit</Link>
                        <span className="px-2 text-muted-foreground">|</span>
                        <Link to={view} className={todayLink}>View Report</Link>
                      </td>
                      <td className={cn(todayTd, "whitespace-nowrap")}>
                        <span className="flex gap-2">
                          <button type="button" className={todayButton} onClick={() => fileNote("Excel", report)}>Excel</button>
                          <button type="button" className={todayButton} onClick={() => fileNote("PDF", report)}>PDF</button>
                          <button type="button" className={todayButton} onClick={() => fileNote("Email", report)}>Email</button>
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </ReportGroup>
            ))}
          </tbody>
        </table>
      </div>
    </TodayCard>
  );
};

const ReportGroup = ({ group, children }: { group: string; children: ReactNode }) => (
  <>
    <tr>
      <th colSpan={3} scope="colgroup" className="bg-muted px-3 py-1.5 text-left text-sm font-semibold">{group}</th>
    </tr>
    {children}
  </>
);

// ---------------------------------------------------------------------------
// 3. Open Tests Report
// ---------------------------------------------------------------------------

const PAGE_SIZES = ["10", "20", "50", "100", "All"];

interface ReportFilters {
  division: string;
  site: string;
  siteType: string;
  testGroup: string;
  chain: string;
  status: string;
}

const BLANK: ReportFilters = { division: "", site: "", siteType: "", testGroup: "", chain: "", status: "Open" };

/** The six filters of the report's own filter panel. Rendered from this list, so the count in the note is what is on the page. */
const FILTER_LABELS: { key: keyof ReportFilters; label: string }[] = [
  { key: "division", label: "Division" },
  { key: "site", label: "Site" },
  { key: "siteType", label: "Site Type" },
  { key: "testGroup", label: "Test Group" },
  { key: "chain", label: "Chain of Reporting for" },
  { key: "status", label: "Open/Past Due" },
];

const OpenTestsReport = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const [draft, setDraft] = useState<ReportFilters>(BLANK);
  const [applied, setApplied] = useState<ReportFilters | null>(null);
  const [pageSize, setPageSize] = useState("20");
  const [page, setPage] = useState(0);
  const [note, setNote] = useState<string | null>(null);

  const visible = visiblePeople(state, person);
  const managers = visible.filter((p) => visible.some((r) => r.managerId === p.id));
  const sites = state.sites.filter((s) => visible.some((p) => p.siteId === s.id));

  const all = openTestsReport(state, person);
  const rows = applied
    ? all.filter((r) => {
        const site = siteById(state, r.person.siteId);
        if (applied.division && site?.division !== applied.division) return false;
        if (applied.site && r.person.siteId !== applied.site) return false;
        if (applied.siteType && site?.siteType !== applied.siteType) return false;
        if (applied.chain && !allReports(state, applied.chain).some((p) => p.id === r.person.id)) return false;
        if (applied.status === "Past Due" && !r.pastDue) return false;
        return true;
      })
    : [];
  const size = pageSize === "All" ? rows.length || 1 : Number(pageSize);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  const current = Math.min(page, pages - 1);
  const shown = rows.slice(current * size, current * size + size);

  const options: Record<keyof ReportFilters, { value: string; label: string }[]> = {
    division: [{ value: "", label: "All" }, ...DIVISIONS.map((d) => ({ value: d, label: d }))],
    site: [{ value: "", label: "All" }, ...sites.map((s) => ({ value: s.id, label: s.name }))],
    siteType: [{ value: "", label: "All" }, ...SITE_TYPES.map((s) => ({ value: s, label: s }))],
    // TBC: real option list (Test Groups are user-defined and live in the database)
    testGroup: [{ value: "", label: "All" }],
    chain: [{ value: "", label: "All" }, ...managers.map((m) => ({ value: m.id, label: `${m.lastName}, ${m.firstName}` }))],
    status: [{ value: "Open", label: "Open" }, { value: "Past Due", label: "Past Due" }],
  };

  const fileNote = (action: string) =>
    setNote(`${action}: today this produces the report as a file. The prototype does not produce the file; on the Modernized side, Export downloads the list on screen.`);

  return (
    <TodayCard title="Open Tests Report" icon={<FileBarChart className="h-5 w-5" aria-hidden />}>
      <fieldset className="mb-4 rounded border border-border p-3">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="grid grid-cols-3 gap-3">
          {FILTER_LABELS.map(({ key, label }) => (
            <label key={key} className="flex flex-col gap-1">
              <span className={todayLabel}>{label}</span>
              <select value={draft[key]} onChange={(e) => setDraft((d) => ({ ...d, [key]: e.target.value }))} className={todayInput}>
                {options[key].map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <button type="button" className={todayButtonPrimary} onClick={() => { setApplied(draft); setPage(0); setNote(null); }}>Display Report</button>
          <Link to={to("/dashboards?step=reports")} className={todayButton}>Return To My Reports</Link>
        </div>
      </fieldset>

      {!applied ? (
        <p className="text-sm text-muted-foreground" data-testid="today-report-idle">Select filters and click Display Report.</p>
      ) : (
        <>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button type="button" className={todayButton} onClick={() => fileNote("Export to PDF")}>Export to PDF</button>
            <button type="button" className={todayButton} onClick={() => fileNote("Email PDF To Me")}>Email PDF To Me</button>
            <button type="button" className={todayButton} onClick={() => fileNote("Export to Excel")}>Export to Excel</button>
            <label className="ml-auto flex items-center gap-2 text-sm">
              Items per page:
              <select value={pageSize} onChange={(e) => { setPageSize(e.target.value); setPage(0); }} className={todayInput}>
                {PAGE_SIZES.map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
          </div>
          {note && <p role="status" className="mb-3 rounded border border-border bg-muted px-3 py-2 text-sm">{note}</p>}
          <div className="overflow-x-auto">
            <table className={todayTable} aria-label="Open Tests Report">
              <thead>
                <tr>
                  <th className={todayTh}>First Name</th>
                  <th className={todayTh}>Last Name</th>
                  <th className={todayTh}>Test</th>
                  <th className={todayTh}>Date Assigned</th>
                  <th className={todayTh}>Past Due Date</th>
                  <th className={todayTh}>First Reports To</th>
                  <th className={todayTh}>Second Reports To</th>
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 ? (
                  <tr><td colSpan={7} className={todayTd}>There were no records found.</td></tr>
                ) : (
                  shown.map((r) => (
                    <tr key={r.key}>
                      <td className={todayTd}>{r.person.firstName}</td>
                      <td className={todayTd}>{r.person.lastName}</td>
                      <td className={todayTd}>{todayTitle(r.training)}</td>
                      <td className={cn(todayTd, "tabular-nums")}>{formatDateToday(r.dateAssigned)}</td>
                      <td className={cn(todayTd, "tabular-nums")}>{formatDateToday(r.pastDueDate)}</td>
                      <td className={todayTd}>{r.firstReportsTo ? fullName(r.firstReportsTo) : ""}</td>
                      <td className={todayTd}>{r.secondReportsTo ? fullName(r.secondReportsTo) : ""}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <span data-testid="today-report-count">{rows.length} records</span>
            {pages > 1 && (
              <span className="ml-auto flex items-center gap-2">
                <button type="button" className={todayButton} disabled={current === 0} onClick={() => setPage(current - 1)}>Prev</button>
                <span>Page {current + 1} of {pages}</span>
                <button type="button" className={todayButton} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Next</button>
              </span>
            )}
          </div>
        </>
      )}
    </TodayCard>
  );
};
