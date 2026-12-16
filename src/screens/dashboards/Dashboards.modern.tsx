import { OptionOnly } from "@/demo/OptionOnly";
import { useOptions } from "@/demo/useOptions";
import { OptionLabel } from "@/components/ProtoLabel";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Mail,
  UsersRound,
  Wrench,
  X,
} from "lucide-react";
import { BarList, type BarListRow } from "@/components/BarList";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { FigureTile } from "@/components/FigureTile";
import { MeterBar } from "@/components/MeterBar";
import { MultiSelectList, type MultiSelectOption } from "@/components/MultiSelectList";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { useSort } from "@/components/SortHeader";
import { ProtoLabel } from "@/components/ProtoLabel";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  GROUP_FIELDS,
  NO_FILTERS,
  activeFilterCount,
  allReports,
  auditTrend,
  completeRows,
  completionByGroup,
  dashboardPeople,
  dashboardRows,
  dashboardSiteIds,
  directReports,
  fullName,
  groupValue,
  managerNotice,
  notCompleteRows,
  noticeManagers,
  personById,
  siteById,
  summarize,
  testScores,
  useCurrentPerson,
  useDomain,
  visiblePeople,
  workOrderSummary,
  type DashboardFilters,
  type DashboardRow,
  type DemoState,
  type GroupField,
  type Lang,
  type Person,
  type ScoreGrouping,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, departmentLabel, formatDate, jobTitleLabel, useT, type StringKey } from "@/i18n";
import { downloadCsv } from "@/lib/exportTable";
import type { StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

type ListKind = "notComplete" | "complete" | "assigned";
type SortKey = "urgency" | "person" | "training" | "due" | "status" | "manager" | "site";
type FilterKey = keyof DashboardFilters;

const PAGE = 25;

const STATUS_TONE: Record<DashboardRow["status"], StatusTone> = {
  notStarted: "muted",
  inProgress: "info",
  completed: "success",
  pastDue: "destructive",
};

/** A group value as people read it: a department, a site name, a manager's name or a job title. */
const groupLabel = (state: DemoState, field: GroupField, value: string, lang: Lang): string =>
  field === "department" ? departmentLabel(value, lang)
  : field === "location" ? siteById(state, value)?.name ?? value
  : field === "manager" ? (personById(state, value) ? fullName(personById(state, value)!) : value)
  : jobTitleLabel(value, lang);

/**
 * Dashboards and reports, Modernized (spec 4.6). Opens on the view Chris Price
 * described on the 12/11 call: trainings assigned, complete, not complete, and
 * who each open one is assigned to, for the viewer's own people (a manager's
 * direct and indirect reports; everyone for an admin). Below it: completion by
 * group, test scores, work orders and the audit tile. Everything on the page
 * follows the filters, and the CSV export is the list as filtered.
 */
export const DashboardsModern = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();

  const [filters, setFilters] = useState<DashboardFilters>(NO_FILTERS);
  // Switching the list by pressing a figure, and searching and sorting it, are
  // outside the base quote: with the scope setting off the list is always
  // "Not complete", in its own order.
  const showOptions = useOptions();
  const [listState, setList] = useState<ListKind>("notComplete");
  const [queryState, setQuery] = useState("");
  const list: ListKind = showOptions ? listState : "notComplete";
  const query = showOptions ? queryState : "";
  const [showAll, setShowAll] = useState(false);
  const [groupField, setGroupField] = useState<GroupField>("location");
  const [scoreBy, setScoreBy] = useState<"person" | "group" | "training">("person");
  const [noticeOpen, setNoticeOpen] = useState(false);
  const sorting = useSort<SortKey>("urgency");
  const sortKey: SortKey = showOptions ? sorting.sortKey : "urgency";
  const { sortDir, toggleSort } = sorting;

  // A different persona has different people: start that view clean.
  useEffect(() => {
    setFilters(NO_FILTERS);
    setQuery("");
    setShowAll(false);
    setList("notComplete");
  }, [viewer.id]);

  const scope = useMemo(() => visiblePeople(state, viewer), [state, viewer]);
  const people = useMemo(() => dashboardPeople(state, viewer, filters), [state, viewer, filters]);
  const rows = useMemo(() => dashboardRows(state, people, filters), [state, people, filters]);
  const summary = useMemo(() => summarize(rows), [rows]);
  const filterCount = activeFilterCount(filters);
  const number = (n: number) => n.toLocaleString(lang === "es" ? "es-US" : "en-US");

  // ---- Filter options: only what the viewer's own people have ------------------
  const options = useMemo(() => {
    const group = (field: GroupField): MultiSelectOption[] => {
      const count = new Map<string, number>();
      for (const p of scope) {
        const value = groupValue(p, field);
        if (value) count.set(value, (count.get(value) ?? 0) + 1);
      }
      return [...count.entries()]
        .map(([value, n]) => ({ id: value, label: groupLabel(state, field, value, lang), trailing: <span className="text-xs tabular-nums text-muted-foreground">{n}</span> }))
        .sort((a, b) => a.label.localeCompare(b.label, lang, { numeric: true }));
    };
    const scoped = dashboardRows(state, scope);
    const trainings = new Map(scoped.map((r) => [r.training.id, r.training]));
    return {
      department: group("department"),
      location: group("location"),
      manager: group("manager"),
      jobTitle: group("jobTitle"),
      trainingIds: [...trainings.values()].map((tr) => ({ id: tr.id, label: tr.title[lang], description: categoryLabel(tr.category, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang)),
      categories: [...new Set([...trainings.values()].map((tr) => tr.category))].map((c) => ({ id: c, label: categoryLabel(c, lang) })).sort((a, b) => a.label.localeCompare(b.label, lang)),
    } satisfies Record<FilterKey, MultiSelectOption[]>;
  }, [state, scope, lang]);

  const FILTER_KEYS: FilterKey[] = ["department", "location", "manager", "jobTitle", "trainingIds", "categories"];
  const setFilter = (key: FilterKey, values: string[]) => {
    setFilters((f) => ({ ...f, [key]: values }));
    setShowAll(false);
  };

  // ---- The list under the figures --------------------------------------------------
  const listRows = useMemo(() => {
    const base = list === "notComplete" ? notCompleteRows(rows) : list === "complete" ? completeRows(rows) : [...notCompleteRows(rows), ...completeRows(rows)];
    const q = query.trim().toLowerCase();
    const found = q
      ? base.filter((r) => fullName(r.person).toLowerCase().includes(q) || r.training.title[lang].toLowerCase().includes(q) || (siteById(state, r.person.siteId)?.name ?? "").toLowerCase().includes(q))
      : base;
    if (sortKey === "urgency") return found;
    const dir = sortDir === "asc" ? 1 : -1;
    const value = (r: DashboardRow): string | number =>
      sortKey === "person" ? `${r.person.lastName} ${r.person.firstName}`
      : sortKey === "training" ? r.training.title[lang]
      : sortKey === "due" ? r.assignment.dueDate
      : r.daysPastDue;
    return [...found].sort((a, b) => {
      const x = value(a);
      const y = value(b);
      return (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), lang)) * dir;
    });
  }, [rows, list, query, sortKey, sortDir, lang, state]);

  const shown = showAll ? listRows : listRows.slice(0, PAGE);

  const statusText = (r: DashboardRow) =>
    r.status === "pastDue" ? (r.daysPastDue === 1 ? t("db.pastDue.one") : t("db.pastDue.many", { n: r.daysPastDue }))
    : r.status === "completed" && r.assignment.completedAt ? t("db.completedOn", { date: formatDate(r.assignment.completedAt, lang) })
    : t(`status.${r.status}` as StringKey);

  const managerName = (p: Person) => {
    const m = personById(state, p.managerId);
    return m ? fullName(m) : t("db.noManager");
  };

  const columns: DataColumn<DashboardRow, SortKey>[] = [
    {
      key: "person", header: t("db.col.person"), sortable: true,
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block font-medium text-foreground">{fullName(r.person)}</span>
          <span className="block text-xs text-muted-foreground">{jobTitleLabel(r.person.jobTitle, lang)}</span>
        </span>
      ),
    },
    {
      key: "training", header: t("db.col.training"), sortable: true,
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block text-foreground">{r.training.title[lang]}</span>
          <span className="block text-xs text-muted-foreground">{categoryLabel(r.training.category, lang)}</span>
        </span>
      ),
    },
    { key: "due", header: t("db.col.due"), sortable: true, cellClassName: "whitespace-nowrap tabular-nums", cell: (r) => formatDate(r.assignment.dueDate, lang, true) },
    { key: "status", header: t("db.col.status"), sortable: true, cell: (r) => <StatusBadge tone={STATUS_TONE[r.status]} label={statusText(r)} className="whitespace-nowrap tabular-nums" /> },
    { key: "manager", header: t("db.col.manager"), cell: (r) => managerName(r.person) },
    { key: "site", header: t("db.col.site"), cell: (r) => siteById(state, r.person.siteId)?.name ?? "" },
  ];

  // ---- Export -------------------------------------------------------------------------
  const exportCsv = () => {
    const headers = [t("db.col.person"), t("db.col.jobTitle"), t("db.col.training"), t("db.col.category"), t("db.col.due"), t("db.col.status"), t("db.col.daysPastDue"), t("db.col.manager"), t("db.col.site"), t("db.col.department")];
    const body = listRows.map((r) => [
      fullName(r.person),
      jobTitleLabel(r.person.jobTitle, lang),
      r.training.title[lang],
      categoryLabel(r.training.category, lang),
      r.assignment.dueDate.slice(0, 10),
      t(`status.${r.status}` as StringKey),
      r.daysPastDue,
      managerName(r.person),
      siteById(state, r.person.siteId)?.name ?? "",
      departmentLabel(r.person.department, lang),
    ]);
    downloadCsv(`barnvista-${list === "notComplete" ? "not-complete" : list}-${new Date().toISOString().slice(0, 10)}.csv`, headers, body);
    toast.success(t("db.export.done", { n: number(body.length) }));
  };
  const simulatedExport = (kind: "Excel" | "PDF") => toast(t("db.export.simulated", { kind, n: number(listRows.length) }));

  // ---- Scope line ------------------------------------------------------------------------
  const direct = directReports(state, viewer.id).length;
  const scopeLine =
    viewer.role === "admin" ? t("db.scope.admin", { n: number(scope.length) })
    : t("db.scope.manager", { n: scope.length, direct, indirect: allReports(state, viewer.id).length - direct });

  const listTitle = list === "notComplete" ? t("db.list.notComplete") : list === "complete" ? t("db.list.complete") : t("db.list.assigned");

  return (
    <div>
      <PageHeader
        title={t("nav.dashboards")}
        subtitle={scopeLine}
        actions={
          <div className="flex flex-wrap gap-2">
            <OptionOnly>
              <Button variant="outline" onClick={() => setNoticeOpen(true)}>
                <Mail className="mr-1.5 h-4 w-4" aria-hidden />
                {t("db.notice.open")}
              </Button>
            </OptionOnly>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button data-testid="export-menu">
                  <Download className="mr-1.5 h-4 w-4" aria-hidden />
                  {t("db.export")}
                  <ChevronDown className="ml-1 h-4 w-4" aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-64">
                <DropdownMenuItem onSelect={exportCsv} data-testid="export-csv">
                  <FileText className="mr-2 h-4 w-4" aria-hidden />
                  <span className="flex-1">{t("db.export.csv")}</span>
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => simulatedExport("Excel")}>
                  <FileSpreadsheet className="mr-2 h-4 w-4" aria-hidden />
                  <span className="flex-1">{t("db.export.excel")}</span>
                  <ProtoLabel kind="simulated" />
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => simulatedExport("PDF")}>
                  <FileText className="mr-2 h-4 w-4" aria-hidden />
                  <span className="flex-1">{t("db.export.pdf")}</span>
                  <ProtoLabel kind="simulated" />
                </DropdownMenuItem>
                <p className="px-2 py-1.5 text-xs text-muted-foreground">{t("db.export.note", { n: number(listRows.length), list: listTitle.toLowerCase() })}</p>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        }
      />

      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={t("db.filters")}>
        {FILTER_KEYS.map((key) => (
          <FilterMenu
            key={key}
            label={t(`db.filter.${key}` as StringKey)}
            options={options[key]}
            selected={filters[key]}
            onChange={(values) => setFilter(key, values)}
            testId={`filter-${key}`}
          />
        ))}
        {filterCount > 0 && (
          <Button variant="ghost" size="sm" onClick={() => setFilters(NO_FILTERS)} data-testid="filters-clear">
            <X className="mr-1 h-3.5 w-3.5" aria-hidden />
            {t("db.filters.clear")}
          </Button>
        )}
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite" data-testid="people-count">
          {t("db.filters.people", { n: number(people.length), total: number(scope.length) })}
        </span>
      </div>

      {scope.length === 0 ? (
        <EmptyState icon={<UsersRound className="h-8 w-8" />} title={t("team.empty.title")} message={t("team.empty.body")} />
      ) : (
        <>
          {/* The opening view: assigned, complete, not complete */}
          <div className="grid grid-cols-3 gap-2 sm:gap-3">
            <FigureTile
              data-testid="fig-assigned"
              label={t("db.fig.assigned")}
              value={number(summary.assigned)}
              helper={t("db.fig.assigned.helper", { n: number(people.length) })}
              icon={<ClipboardList className="hidden h-4 w-4 sm:block" aria-hidden />}
              pressed={showOptions ? list === "assigned" : undefined}
              onPress={showOptions ? () => { setList("assigned"); setShowAll(false); } : undefined}
            />
            <FigureTile
              data-testid="fig-complete"
              delay={60}
              label={t("db.fig.complete")}
              value={number(summary.complete)}
              helper={t("db.fig.complete.helper", { percent: summary.percent })}
              icon={<CheckCircle2 className="hidden h-4 w-4 sm:block" aria-hidden />}
              tone="success"
              pressed={showOptions ? list === "complete" : undefined}
              onPress={showOptions ? () => { setList("complete"); setShowAll(false); } : undefined}
            />
            <FigureTile
              data-testid="fig-notComplete"
              delay={120}
              label={t("db.fig.notComplete")}
              value={number(summary.notComplete)}
              helper={summary.peopleNotComplete === 1 ? t("db.fig.notComplete.helper.one") : t("db.fig.notComplete.helper", { n: number(summary.peopleNotComplete) })}
              icon={<AlertTriangle className="hidden h-4 w-4 sm:block" aria-hidden />}
              tone={summary.notComplete ? "destructive" : "neutral"}
              pressed={showOptions ? list === "notComplete" : undefined}
              onPress={showOptions ? () => { setList("notComplete"); setShowAll(false); } : undefined}
            />
          </div>

          {/* How the total splits */}
          {summary.assigned > 0 && (
            <div className="mt-3">
              <div className="flex h-2 w-full gap-0.5 overflow-hidden rounded-full" role="img" aria-label={t("db.split.aria", { complete: summary.complete, notYetDue: summary.notYetDue, pastDue: summary.pastDue })}>
                {summary.complete > 0 && <span className="rounded-full bg-success" style={{ flexGrow: summary.complete }} />}
                {summary.notYetDue > 0 && <span className="rounded-full bg-muted-foreground/40" style={{ flexGrow: summary.notYetDue }} />}
                {summary.pastDue > 0 && <span className="rounded-full bg-destructive" style={{ flexGrow: summary.pastDue }} />}
              </div>
              <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-muted-foreground">
                <li className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-success" aria-hidden />{t("db.split.complete", { n: number(summary.complete) })}</li>
                <li className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-muted-foreground/40" aria-hidden />{t("db.split.notYetDue", { n: number(summary.notYetDue) })}</li>
                <li className="inline-flex items-center gap-1.5" data-testid="split-pastDue"><span className="h-2 w-2 rounded-full bg-destructive" aria-hidden />{t("db.split.pastDue", { n: number(summary.pastDue) })}</li>
              </ul>
            </div>
          )}

          {/* Who */}
          <section className="mt-6" aria-labelledby="db-list-title">
            <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <div>
                <h2 id="db-list-title" className="text-lg font-medium tracking-tight text-foreground" data-testid="list-title">
                  {listTitle} <span className="tabular-nums text-muted-foreground">({number(listRows.length)})</span>
                </h2>
              </div>
              <OptionOnly className="w-full md:w-auto">
                <SearchInput value={query} onChange={(v) => { setQuery(v); setShowAll(false); }} placeholder={t("db.search")} containerClassName="min-w-0 flex-1 md:w-72 md:flex-none" />
              </OptionOnly>
            </div>
            <DataTable
              columns={columns}
              rows={shown}
              getRowKey={(r) => r.assignment.id}
              sort={showOptions ? { sortKey, sortDir, onSort: toggleSort } : undefined}
              mobile="stack"
              minWidth="min-w-[860px]"
              ariaLabel={listTitle}
              empty={
                <span data-testid="list-empty">
                  {list === "notComplete" && !query && summary.assigned > 0 ? t("db.list.empty.allDone") : t("db.list.empty")}
                </span>
              }
              footer={
                listRows.length > PAGE ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
                    <span>{t("db.list.showing", { shown: number(shown.length), total: number(listRows.length) })}</span>
                    <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)} data-testid="list-show-all">
                      {showAll ? t("db.list.showFewer") : t("db.list.showAll", { n: number(listRows.length) })}
                    </Button>
                  </div>
                ) : undefined
              }
            />
          </section>

          {/* More measures */}
          <section className="mt-8" aria-labelledby="db-more-title">
            <div className="mb-3 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <h2 id="db-more-title" className="text-lg font-medium tracking-tight text-foreground">{t("db.more.title")}</h2>
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t("db.groupBy")}>
                <span className="text-xs text-muted-foreground">{t("db.groupBy")}</span>
                <SegmentedSwitch<GroupField>
                  ariaLabel={t("db.groupBy")}
                  value={groupField}
                  onChange={setGroupField}
                  options={GROUP_FIELDS.map((f) => ({ value: f, label: t(`db.filter.${f}` as StringKey) }))}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <OptionOnly bare><CompletionByGroup state={state} rows={rows} field={groupField} /></OptionOnly>
              <TestScores state={state} rows={rows} field={groupField} by={scoreBy} onBy={setScoreBy} />
              <WorkOrders state={state} siteIds={dashboardSiteIds(state, people, viewer)} to={to("/work-orders")} />
              <Audits state={state} siteIds={dashboardSiteIds(state, people, viewer)} />
            </div>
          </section>
        </>
      )}

      <NoticeDialog open={showOptions && noticeOpen} onOpenChange={setNoticeOpen} state={state} viewer={viewer} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Filter menu
// ---------------------------------------------------------------------------

const FilterMenu = ({
  label,
  options,
  selected,
  onChange,
  testId,
}: {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  testId: string;
}) => {
  const { t } = useT();
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid={testId}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
            selected.length ? "border-brand bg-brand text-brand-foreground" : "border-border bg-card text-foreground hover:border-muted-foreground",
          )}
        >
          {label}
          {selected.length > 0 && <span className="rounded-full bg-brand-foreground/20 px-1.5 text-[10px] tabular-nums">{selected.length}</span>}
          <ChevronDown className="h-3.5 w-3.5" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(20rem,calc(100vw-2rem))] p-3">
        <p className="mb-2 text-sm font-medium text-foreground">{label}</p>
        <MultiSelectList
          options={options}
          selected={selected}
          onChange={onChange}
          searchable={options.length > 8}
          searchPlaceholder={t("db.filter.search")}
          countLabel={(n, total) => t("db.filter.selected", { n, total })}
          selectAllLabel={t("db.filter.selectAll")}
          clearAllLabel={t("db.filter.clearAll")}
          emptyLabel={t("db.filter.empty")}
          maxHeightClass="max-h-64"
        />
      </PopoverContent>
    </Popover>
  );
};

// ---------------------------------------------------------------------------
// Completion by group
// ---------------------------------------------------------------------------

const CompletionByGroup = ({ state, rows, field }: { state: DemoState; rows: DashboardRow[]; field: GroupField }) => {
  const { t, lang } = useT();
  const [all, setAll] = useState(false);
  const groups = completionByGroup(rows, field);
  const shown = all ? groups : groups.slice(0, 8);
  const bars: BarListRow[] = shown.map((g) => {
    const label = groupLabel(state, field, g.value, lang);
    return {
      key: g.value,
      label,
      detail: t("db.byGroup.detail", { complete: g.complete, assigned: g.assigned, pastDue: g.pastDue }),
      value: g.percent,
      valueLabel: `${g.percent}%`,
      tone: "brand",
      ariaLabel: t("db.byGroup.aria", { group: label, percent: g.percent, complete: g.complete, assigned: g.assigned }),
    };
  });
  return (
    <Card className="p-5" data-testid="card-completion">
      <div className="flex items-center gap-2">
        <GraduationCap className="h-4 w-4 text-muted-foreground" aria-hidden />
        <SectionHeader className="mb-0">{t("db.byGroup.title", { field: t(`db.filter.${field}` as StringKey).toLowerCase() })}</SectionHeader>
        <OptionLabel className="ml-auto" />
      </div>
      {bars.length ? (
        <>
          <BarList rows={bars} />
          {groups.length > 8 && (
            <Button variant="ghost" size="sm" className="mt-3" onClick={() => setAll((v) => !v)}>
              {all ? t("db.list.showFewer") : t("db.showAllGroups", { n: groups.length })}
            </Button>
          )}
        </>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("db.chart.empty")}</p>
      )}
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Test scores
// ---------------------------------------------------------------------------

const TestScores = ({
  state,
  rows,
  field,
  by,
  onBy,
}: {
  state: DemoState;
  rows: DashboardRow[];
  field: GroupField;
  by: "person" | "group" | "training";
  onBy: (by: "person" | "group" | "training") => void;
}) => {
  const { t, lang } = useT();
  const [all, setAll] = useState(false);
  const grouping: ScoreGrouping = by === "group" ? field : by;
  const scores = testScores(rows, grouping);
  const shown = all ? scores : scores.slice(0, 8);
  const overall = scores.length ? Math.round(testScores(rows, "training").reduce((n, s) => n + s.average * s.tests, 0) / Math.max(1, testScores(rows, "training").reduce((n, s) => n + s.tests, 0))) : null;
  const bars: BarListRow[] = shown.map((s) => {
    const person = by === "person" ? personById(state, s.key) : undefined;
    const label = by === "person" ? (person ? fullName(person) : s.key) : by === "training" ? state.trainings.find((tr) => tr.id === s.key)?.title[lang] ?? s.key : groupLabel(state, field, s.key, lang);
    return {
      key: s.key,
      label,
      detail: [
        s.tests === 1 ? t("db.scores.tests.one") : t("db.scores.tests", { n: s.tests }),
        s.failedAttempts ? (s.failedAttempts === 1 ? t("db.scores.failed.one") : t("db.scores.failed", { n: s.failedAttempts })) : null,
      ].filter(Boolean).join(" · "),
      value: s.average,
      valueLabel: `${s.average}%`,
      tone: "brand",
      ariaLabel: t("db.scores.aria", { name: label, score: s.average }),
    };
  });
  return (
    <Card className="p-5" data-testid="card-scores">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ClipboardCheck className="h-4 w-4 text-muted-foreground" aria-hidden />
          <SectionHeader className="mb-0">{t("db.scores.title")}</SectionHeader>
        </div>
        <SegmentedSwitch
          ariaLabel={t("db.scores.by")}
          value={by}
          onChange={(v) => { onBy(v); setAll(false); }}
          options={[
            { value: "person", label: t("db.scores.byPerson") },
            { value: "group", label: t("db.scores.byGroup") },
            { value: "training", label: t("db.scores.byTraining") },
          ]}
        />
      </div>
      <p className="mb-4 mt-1 text-xs text-muted-foreground">
        {overall === null ? t("db.scores.hint") : t("db.scores.hint.avg", { avg: overall })}
      </p>
      {bars.length ? (
        <>
          <BarList rows={bars} />
          {scores.length > 8 && (
            <Button variant="ghost" size="sm" className="mt-3" onClick={() => setAll((v) => !v)}>
              {all ? t("db.list.showFewer") : t("db.scores.showAll", { n: scores.length })}
            </Button>
          )}
        </>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("db.scores.empty")}</p>
      )}
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Work orders
// ---------------------------------------------------------------------------

const MiniStat = ({ label, value, tone }: { label: string; value: number; tone?: "destructive" }) => (
  <div className="rounded-lg border border-border p-3">
    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{label}</p>
    <p className={cn("mt-0.5 text-2xl font-medium tabular-nums", tone === "destructive" && value > 0 ? "text-destructive" : "text-foreground")}>{value}</p>
  </div>
);

const WorkOrders = ({ state, siteIds, to }: { state: DemoState; siteIds: Set<string>; to: ReturnType<ReturnType<typeof useScreenTo>> }) => {
  const { t } = useT();
  const wo = workOrderSummary(state, siteIds);
  const top = wo.bySite.slice(0, 4);
  const max = Math.max(1, ...top.map((s) => s.outstanding));
  return (
    <Card className="p-5" data-testid="card-workorders">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Wrench className="h-4 w-4 text-muted-foreground" aria-hidden />
          <SectionHeader className="mb-0">{t("db.wo.title")}</SectionHeader>
        </div>
        <Link to={to} className="rounded text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          {t("db.wo.open")}
        </Link>
      </div>
      {wo.total ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label={t("db.wo.outstanding")} value={wo.outstanding} />
            <MiniStat label={t("db.wo.pastDue")} value={wo.pastDue} tone="destructive" />
            <MiniStat label={t("db.wo.emergency")} value={wo.emergency} tone="destructive" />
            <MiniStat label={t("db.wo.completed30")} value={wo.completedRecently} />
          </div>
          <div className="mt-4">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-foreground">{t("db.wo.completion")}</span>
              <span className="font-medium tabular-nums text-foreground">{wo.completionPercent}%</span>
            </div>
            <MeterBar value={wo.completionPercent} tone="brand" label={t("db.wo.completion")} className="mt-1.5" />
            <p className="mt-1.5 text-xs text-muted-foreground">{t("db.wo.statusLine", { pending: wo.pending, open: wo.open, completed: wo.completed, total: wo.total })}</p>
          </div>
          {top.length > 0 && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-muted-foreground">{t("db.wo.bySite")}</p>
              <BarList
                rows={top.map((s) => {
                  const name = siteById(state, s.siteId)?.name ?? s.siteId;
                  return {
                    key: s.siteId,
                    label: name,
                    detail: s.pastDue ? t("db.wo.sitePastDue", { n: s.pastDue }) : undefined,
                    value: (s.outstanding / max) * 100,
                    valueLabel: s.outstanding,
                    ariaLabel: t("db.wo.siteAria", { site: name, n: s.outstanding }),
                  };
                })}
              />
            </div>
          )}
        </>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("db.wo.empty")}</p>
      )}
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Audit results (read from the Audits area's records; an admin can open it from here)
// ---------------------------------------------------------------------------

const Audits = ({ state, siteIds }: { state: DemoState; siteIds: Set<string> }) => {
  const { t, lang } = useT();
  const to = useScreenTo();
  const viewer = useCurrentPerson();
  const trend = auditTrend(state, siteIds);
  const latest = trend[trend.length - 1];
  const monthName = (month: string) => {
    const [y, m] = month.split("-").map(Number);
    return new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "short" }).format(new Date(y, m - 1, 1));
  };
  return (
    <Card className="p-5" data-testid="card-audits">
      <div className="flex items-center gap-2">
        <ClipboardCheck className="h-4 w-4 text-muted-foreground" aria-hidden />
        <SectionHeader className="mb-0">{t("db.audit.title")}</SectionHeader>
        {viewer.role === "admin" && (
          <Link
            to={to("/audits?tab=results")}
            data-testid="audits-link"
            className="ml-auto inline-flex items-center gap-1 rounded text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            {t("db.audit.open")}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        )}
      </div>
      {latest ? (
        <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
          <div>
            <p className="text-4xl font-medium tracking-tight tabular-nums text-foreground">{latest.score}%</p>
            <p className="mt-1 text-xs text-muted-foreground">{t("db.audit.latest", { month: monthName(latest.month) })}</p>
          </div>
          <ol className="flex flex-1 items-end gap-2" aria-label={t("db.audit.trend")}>
            {trend.map((m) => (
              <li key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${monthName(m.month)}: ${m.score}%`}>
                <span className="text-[11px] tabular-nums text-muted-foreground">{m.score}</span>
                <span className="flex h-16 w-full max-w-[24px] items-end">
                  <span className={cn("w-full rounded-t", m === latest ? "bg-brand" : "bg-brand/40")} style={{ height: `${m.score}%` }} />
                </span>
                <span className="text-[11px] text-muted-foreground">{monthName(m.month)}</span>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className="py-6 text-center text-sm text-muted-foreground">{t("db.audit.empty")}</p>
      )}
    </Card>
  );
};

// ---------------------------------------------------------------------------
// Monthly manager notice (preview)
// ---------------------------------------------------------------------------

const NoticeDialog = ({ open, onOpenChange, state, viewer }: { open: boolean; onOpenChange: (open: boolean) => void; state: DemoState; viewer: Person }) => {
  const { t, lang } = useT();
  const managers = useMemo(() => noticeManagers(state, viewer), [state, viewer]);
  const [managerId, setManagerId] = useState<string>("");
  const manager = managers.find((m) => m.id === managerId) ?? managers.find((m) => m.id === viewer.id) ?? managers[0];
  const notice = manager ? managerNotice(state, manager) : null;
  const month = new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "long", year: "numeric" }).format(new Date());
  const line = (r: DashboardRow) => (
    <li key={r.assignment.id} className="flex items-baseline justify-between gap-3 py-1.5">
      <span className="min-w-0">
        <span className="font-medium text-foreground">{fullName(r.person)}</span>
        <span className="text-muted-foreground"> · {r.training.title[lang]}</span>
      </span>
      <span className={cn("shrink-0 whitespace-nowrap text-xs tabular-nums", r.status === "pastDue" ? "font-medium text-destructive" : "text-muted-foreground")}>
        {r.status === "pastDue" ? (r.daysPastDue === 1 ? t("db.pastDue.one") : t("db.pastDue.many", { n: r.daysPastDue })) : t("db.notice.due", { date: formatDate(r.assignment.dueDate, lang) })}
      </span>
    </li>
  );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {t("db.notice.title")}
            <ProtoLabel kind="simulated" />
          </DialogTitle>
          <DialogDescription>{t("db.notice.description")}</DialogDescription>
        </DialogHeader>

        {managers.length > 1 && manager && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">{t("db.notice.for")}</span>
            <Select value={manager.id} onValueChange={setManagerId}>
              <SelectTrigger aria-label={t("db.notice.for")}><SelectValue /></SelectTrigger>
              <SelectContent>
                {managers.map((m) => (
                  <SelectItem key={m.id} value={m.id}>{fullName(m)} · {jobTitleLabel(m.jobTitle, lang)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}

        {notice ? (
          <div className="rounded-lg border border-border bg-card text-sm" data-testid="notice-preview">
            <div className="space-y-0.5 border-b border-border bg-muted/40 px-4 py-3 text-xs text-muted-foreground">
              <p><span className="font-medium text-foreground">{t("db.notice.to")}</span> {fullName(notice.manager)}</p>
              <p><span className="font-medium text-foreground">{t("db.notice.subject")}</span> {t("db.notice.subjectLine", { month, pastDue: notice.pastDue.length, upcoming: notice.upcoming.length })}</p>
            </div>
            <div className="space-y-4 px-4 py-4">
              <p className="text-foreground">{t("db.notice.intro", { name: notice.manager.firstName, people: notice.people, pastDue: notice.pastDue.length, upcoming: notice.upcoming.length })}</p>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("db.notice.pastDue", { n: notice.pastDue.length })}</p>
                {notice.pastDue.length ? (
                  <ul className="mt-1 divide-y divide-border">{notice.pastDue.slice(0, 6).map(line)}</ul>
                ) : (
                  <p className="mt-1 text-muted-foreground">{t("db.notice.pastDue.none")}</p>
                )}
                {notice.pastDue.length > 6 && <p className="mt-1 text-xs text-muted-foreground">{t("db.notice.more", { n: notice.pastDue.length - 6 })}</p>}
              </div>
              <div>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("db.notice.upcoming", { n: notice.upcoming.length })}</p>
                {notice.upcoming.length ? (
                  <ul className="mt-1 divide-y divide-border">{notice.upcoming.slice(0, 6).map(line)}</ul>
                ) : (
                  <p className="mt-1 text-muted-foreground">{t("db.notice.upcoming.none")}</p>
                )}
                {notice.upcoming.length > 6 && <p className="mt-1 text-xs text-muted-foreground">{t("db.notice.more", { n: notice.upcoming.length - 6 })}</p>}
              </div>
              <p className="text-xs text-muted-foreground">{t("db.notice.footer")}</p>
            </div>
          </div>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">{t("db.notice.none")}</p>
        )}
      </DialogContent>
    </Dialog>
  );
};
