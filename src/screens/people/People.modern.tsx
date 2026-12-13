import { OptionOnly } from "@/demo/OptionOnly";
import { OptionLabel } from "@/components/ProtoLabel";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, FileDown, Layers, ListChecks, UserPlus, Users } from "lucide-react";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { FilterMenu } from "@/components/FilterMenu";
import { FilterPill } from "@/components/FilterPill";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  GROUP_FIELDS,
  NO_ROSTER_FILTERS,
  assignmentStatus,
  assignmentsFor,
  fullName,
  groupSummaries,
  groupValues,
  lastImport,
  personById,
  roster,
  runSampleImport,
  sampleImportDone,
  siteById,
  updateDomain,
  useDomain,
  type DemoState,
  type GroupField,
  type ImportChangeType,
  type ImportRun,
  type Person,
  type RosterFilters,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { departmentLabel, formatDate, groupValueLabel, jobTitleLabel, useT, type StringKey } from "@/i18n";
import { ProtoLabel } from "@/components/ProtoLabel";
import { cn } from "@/lib/utils";
import { AddPersonDialog, PersonBadges, PersonPage } from "./PersonPage";

type Tab = "roster" | "groups" | "imports";
const PARAMS = ["tab", "person", "add"] as const;
const PAGE = 25;
const CHANGE_TONE: Record<ImportChangeType, "success" | "info" | "destructive" | "brand" | "warning"> = {
  added: "success",
  changed: "info",
  terminated: "destructive",
  rehired: "brand",
  transferred: "warning",
};

/**
 * People, Modernized (spec 4.3). The roster comes from the weekly Paylocity
 * file; the card at the top says what the last file changed. Groups are the
 * four fields on each person, so a transfer changes a person's training on its
 * own. A person can also be added by hand.
 *
 * What is open (tab, a person, the add form) lives in the URL, so the laptop
 * window and the phone frame stay on the same thing.
 */
export const PeopleModern = () => {
  const state = useDomain();
  const { t } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const requested = params.get("tab");
  const tab: Tab = requested === "groups" || requested === "imports" ? requested : "roster";
  const openPerson = personById(state, params.get("person"));
  const adding = params.get("add") === "1";

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const key of PARAMS) {
      const value = key in patch ? patch[key] : params.get(key);
      if (value) next.set(key, value);
    }
    navigate(to(`/people?${next.toString()}`));
  };

  if (openPerson) return <PersonPage person={openPerson} onBack={() => go({ person: null })} onOpen={(id) => go({ person: id })} />;

  const active = state.people.filter((p) => p.status === "active").length;
  const terminated = state.people.length - active;
  const manual = state.people.filter((p) => p.source === "manual").length;

  return (
    <div>
      <PageHeader
        title={t("nav.people")}
        subtitle={t("pp.subtitle", { active, terminated, manual })}
        actions={
          <Button onClick={() => go({ add: "1" })} data-testid="pp-add">
            <UserPlus className="mr-1.5 h-4 w-4" aria-hidden />
            {t("pp.add")}
          </Button>
        }
      />

      {/* The last-import card is outside the base quote; the Imports tab carries the sample import. */}
      <OptionOnly bare><ImportCard onOpen={(id) => go({ person: id })} onHistory={() => go({ tab: "imports" })} /></OptionOnly>

      <SegmentedSwitch
        size="md"
        ariaLabel={t("pp.tabs")}
        value={tab}
        onChange={(v) => go({ tab: v === "roster" ? null : v })}
        className="mb-4 max-w-full self-start overflow-x-auto"
        options={[
          { value: "roster" as const, label: t("pp.tab.roster"), icon: <Users className="h-3.5 w-3.5" aria-hidden /> },
          { value: "groups" as const, label: t("pp.tab.groups"), icon: <Layers className="h-3.5 w-3.5" aria-hidden /> },
          { value: "imports" as const, label: t("pp.tab.imports"), icon: <ListChecks className="h-3.5 w-3.5" aria-hidden /> },
        ]}
      />

      {tab === "roster" ? <Roster onOpen={(id) => go({ person: id })} /> : tab === "groups" ? <Groups /> : <Imports onOpen={(id) => go({ person: id })} />}

      <AddPersonDialog open={adding} onClose={() => go({ add: null })} onCreated={(id) => go({ add: null, person: id })} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// The last import
// ---------------------------------------------------------------------------

const COUNT_KEYS: ImportChangeType[] = ["added", "changed", "terminated", "rehired", "transferred"];

const RunChanges = ({ run, onOpen, onMore }: { run: ImportRun; onOpen: (id: string) => void; onMore?: () => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  if (run.changes.length === 0 && run.warnings.length === 0) return <p className="mt-2 text-xs text-muted-foreground">{t("pp.import.noDetail")}</p>;
  return (
    <>
      <ul className="mt-3 divide-y divide-border" data-testid="pp-import-changes">
        {run.changes.map((c, i) => {
          const person = personById(state, c.personId);
          return (
            <li key={`${c.personId}-${i}`} className={cn("flex-col gap-1 py-2 sm:flex-row sm:items-start sm:gap-3", onMore && i >= 3 ? "hidden md:flex" : "flex")} data-testid="pp-import-change" data-type={c.type}>
              <StatusBadge tone={CHANGE_TONE[c.type]} label={t(`import.${c.type}` as StringKey)} className="self-start" />
              <p className="min-w-0 text-sm">
                {person ? (
                  <button type="button" onClick={() => onOpen(person.id)} className="font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                    {fullName(person)}
                  </button>
                ) : (
                  <span className="font-medium text-foreground">{t("company.unknownPerson")}</span>
                )}
                <span className="text-muted-foreground"> · {c.detail[lang]}</span>
              </p>
            </li>
          );
        })}
      </ul>
      {onMore && run.changes.length > 3 && (
        <button type="button" onClick={onMore} className="mt-1 text-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 md:hidden" data-testid="pp-import-more">
          {t("pp.import.more", { n: run.changes.length })}
        </button>
      )}
      {run.warnings.map((w, i) => {
        const person = personById(state, w.personId);
        return (
          <p key={i} className="mt-2 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground" data-testid="pp-import-warning">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <span>
              {person && <span className="font-medium">{fullName(person)}: </span>}
              {w.message[lang]}
            </span>
          </p>
        );
      })}
    </>
  );
};

const RunCounts = ({ run }: { run: ImportRun }) => {
  const { t } = useT();
  return (
    <dl className="mt-3 grid grid-cols-5 gap-1.5 text-center sm:max-w-xl" data-testid="pp-import-counts">
      {COUNT_KEYS.map((key) => (
        <div key={key} className="rounded-md border border-border bg-muted/30 px-1 py-2" data-count={key}>
          <dd className="text-lg font-medium tabular-nums text-foreground">{run.counts[key]}</dd>
          <dt className="truncate text-[11px] text-muted-foreground">{t(`import.${key}` as StringKey)}</dt>
        </div>
      ))}
    </dl>
  );
};

const ImportCard = ({ onOpen, onHistory }: { onOpen: (id: string) => void; onHistory: () => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const run = lastImport(state);
  const done = sampleImportDone(state);

  const runSample = () => {
    updateDomain((s) => runSampleImport(s));
    toast.success(t("pp.import.sample.toast"));
  };

  return (
    <Card className="mb-4 p-4" data-testid="pp-import-card" data-run={run?.id ?? ""}>
      <div className="flex flex-wrap items-center gap-2">
        <FileDown className="h-4 w-4 text-brand" aria-hidden />
        <p className="font-medium text-foreground">{t("company.importTitle")}</p>
        <ProtoLabel kind="newService" />
        {run?.sample && <StatusBadge tone="info" label={t("pp.import.sample.badge")} />}
        <OptionLabel className="ml-auto" />
      </div>
      {run ? (
        <>
          <p className="mt-1 text-sm text-muted-foreground">{t("pp.import.line", { date: formatDate(run.date, lang, true) })}</p>
          <RunCounts run={run} />
          <RunChanges run={run} onOpen={onOpen} onMore={onHistory} />
        </>
      ) : (
        <p className="mt-1 text-sm text-muted-foreground">{t("company.noImport")}</p>
      )}
      <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center">
        <p className="min-w-0 flex-1 text-xs text-muted-foreground">{done ? t("pp.import.sample.done") : ""}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={onHistory}>{t("pp.import.history")}</Button>
          <Button variant="outline" size="sm" onClick={runSample} disabled={done} data-testid="pp-import-sample">{t("pp.import.sample")}</Button>
        </div>
      </div>
    </Card>
  );
};

const Imports = ({ onOpen }: { onOpen: (id: string) => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const runs = useMemo(() => [...state.importRuns].sort((a, b) => b.date.localeCompare(a.date)), [state.importRuns]);
  const done = sampleImportDone(state);
  const runSample = () => {
    updateDomain((s) => runSampleImport(s));
    toast.success(t("pp.import.sample.toast"));
  };
  return (
    <div data-testid="pp-imports">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <ProtoLabel kind="newService" />
        <Button variant="outline" size="sm" onClick={runSample} disabled={done} className="ml-auto" data-testid="pp-imports-sample">{t("pp.import.sample")}</Button>
      </div>
      <ul className="space-y-3">
        {runs.map((run) => (
          <li key={run.id}>
            <Card className="p-4" data-testid="pp-import-run" data-run={run.id}>
              <p className="flex flex-wrap items-center gap-2 font-medium text-foreground">
                {formatDate(run.date, lang, true)}
                {run.sample && <StatusBadge tone="info" label={t("pp.import.sample.badge")} />}
                {run.warnings.length > 0 && <StatusBadge tone="warning" label={run.warnings.length === 1 ? t("company.warnings.one") : t("company.warnings.many", { n: run.warnings.length })} />}
              </p>
              <RunCounts run={run} />
              <RunChanges run={run} onOpen={onOpen} />
            </Card>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Roster
// ---------------------------------------------------------------------------

/** "3 open · 1 past due", or "All current". */
const trainingLine = (state: DemoState, person: Person, t: (key: StringKey, vars?: Record<string, string | number>) => string): { text: string; late: boolean } => {
  const mine = assignmentsFor(state, person.id);
  const pastDue = mine.filter((a) => assignmentStatus(a) === "pastDue").length;
  const open = mine.filter((a) => a.progress !== "completed").length;
  if (person.status !== "active") return { text: t("pp.training.kept", { n: state.assignments.filter((a) => a.personId === person.id).length }), late: false };
  if (open === 0) return { text: mine.length ? t("pp.training.current") : t("pp.training.none"), late: false };
  return { text: pastDue ? t("pp.training.openLate", { open, pastDue }) : t("pp.training.open", { open }), late: pastDue > 0 };
};

const Roster = ({ onOpen }: { onOpen: (id: string) => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const [filters, setFilters] = useState<RosterFilters>(NO_ROSTER_FILTERS);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  useEffect(() => setShowAll(false), [filters, query]);

  const rows = useMemo(() => roster(state, filters, query), [state, filters, query]);
  const shown = showAll ? rows : rows.slice(0, PAGE);
  const filterLabels = {
    search: t("db.filter.search"),
    selected: (n: number, total: number) => t("db.filter.selected", { n, total }),
    selectAll: t("db.filter.selectAll"),
    clearAll: t("db.filter.clearAll"),
    empty: t("db.filter.empty"),
  };
  const optionsFor = (field: GroupField) =>
    groupValues(state, field)
      .map((v) => ({ id: v.value, label: groupValueLabel(state, field, v.value, lang), description: t("team.peopleCount", { n: v.people.length }) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  const valuesOf = (field: GroupField) => (field === "department" ? filters.department : field === "location" ? filters.location : field === "manager" ? filters.manager : filters.jobTitle);
  const setValues = (field: GroupField, values: string[]) => setFilters((f) => ({ ...f, [field]: values }));
  const filtered = GROUP_FIELDS.some((f) => valuesOf(f).length > 0) || filters.source !== "all" || filters.status !== "active" || query.trim() !== "";
  const manager = (p: Person) => {
    const m = personById(state, p.managerId);
    return m ? fullName(m) : <span className="text-warning">{t("pp.noManager")}</span>;
  };

  const columns: DataColumn<Person>[] = [
    {
      key: "name", header: t("pp.col.name"),
      cell: (p) => (
        <span className="block min-w-0">
          <span className="block font-medium text-foreground">{fullName(p)}</span>
          <span className="block text-xs text-muted-foreground">{jobTitleLabel(p.jobTitle, lang)}</span>
        </span>
      ),
    },
    { key: "department", header: t("db.filter.department"), cell: (p) => departmentLabel(p.department, lang) },
    { key: "location", header: t("db.filter.location"), cell: (p) => siteById(state, p.siteId)?.name },
    { key: "manager", header: t("db.filter.manager"), cell: manager },
    { key: "language", header: t("pp.col.language"), hideBelow: "lg", cell: (p) => t(p.language === "es" ? "lang.es" : "lang.en") },
    { key: "status", header: t("pp.col.status"), cell: (p) => <PersonBadges person={p} /> },
    {
      key: "training", header: t("pp.col.training"),
      cell: (p) => {
        const line = trainingLine(state, p, t);
        return <span className={cn("text-sm tabular-nums", line.late ? "font-medium text-destructive" : "text-muted-foreground")}>{line.text}</span>;
      },
    },
  ];

  return (
    <div data-testid="pp-roster" data-count={rows.length}>
      <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SegmentedSwitch
          size="md"
          ariaLabel={t("pp.col.status")}
          value={filters.status}
          onChange={(v) => setFilters((f) => ({ ...f, status: v }))}
          className="self-start"
          options={[
            { value: "active" as const, label: t("pp.status.active") },
            { value: "terminated" as const, label: t("pp.status.terminated") },
            { value: "all" as const, label: t("pp.status.all") },
          ]}
        />
        <SearchInput value={query} onChange={setQuery} placeholder={t("pp.search.placeholder")} ariaLabel={t("pp.search.placeholder")} containerClassName="w-full lg:ml-auto lg:max-w-sm" />
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("pp.filters")}>
        {GROUP_FIELDS.map((field) => (
          <FilterMenu key={field} testId={`pp-filter-${field}`} label={t(`db.filter.${field}` as StringKey)} options={optionsFor(field)} selected={valuesOf(field)} onChange={(v) => setValues(field, v)} labels={filterLabels} />
        ))}
        <FilterPill active={filters.source === "manual"} onClick={() => setFilters((f) => ({ ...f, source: f.source === "manual" ? "all" : "manual" }))}>{t("pp.source.manual")}</FilterPill>
        {filtered && (
          <button type="button" onClick={() => { setFilters(NO_ROSTER_FILTERS); setQuery(""); }} className="text-xs text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40" data-testid="pp-clear">
            {t("pp.clear")}
          </button>
        )}
        <span className="ml-auto text-xs tabular-nums text-muted-foreground" aria-live="polite" data-testid="pp-count">{rows.length === 1 ? t("pp.count.one") : t("pp.count", { n: rows.length })}</span>
      </div>

      <DataTable ariaLabel={t("pp.tab.roster")} columns={columns} rows={shown} getRowKey={(p) => p.id} onRowClick={(p) => onOpen(p.id)} className="hidden md:block" minWidth="min-w-[920px]" empty={t("pp.empty")} />
      <ul className="space-y-2 md:hidden" data-testid="pp-cards">
        {shown.length === 0 && <li className="rounded-lg border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">{t("pp.empty")}</li>}
        {shown.map((p) => {
          const line = trainingLine(state, p, t);
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => onOpen(p.id)}
                data-testid="pp-card"
                data-person={p.id}
                className="w-full rounded-lg border border-border bg-card p-3 text-left shadow-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.99] motion-reduce:transition-none"
              >
                <span className="flex items-start gap-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium text-foreground">{fullName(p)}</span>
                    <span className="block text-xs text-muted-foreground">{jobTitleLabel(p.jobTitle, lang)} · {siteById(state, p.siteId)?.name}</span>
                  </span>
                  <PersonBadges person={p} />
                </span>
                <span className={cn("mt-1.5 block text-xs tabular-nums", line.late ? "font-medium text-destructive" : "text-muted-foreground")}>{line.text}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {rows.length > PAGE && !showAll && (
        <div className="mt-2 text-center">
          <Button variant="ghost" size="sm" onClick={() => setShowAll(true)} data-testid="pp-show-all">{t("pp.showAll", { n: rows.length })}</Button>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Groups
// ---------------------------------------------------------------------------

const Groups = () => {
  const state = useDomain();
  const { t, lang } = useT();
  const to = useScreenTo();
  const [field, setField] = useState<GroupField>("department");
  const rows = useMemo(() => groupSummaries(state, field), [state, field]);
  return (
    <div data-testid="pp-groups" data-field={field}>
      <SegmentedSwitch<GroupField>
        size="md"
        ariaLabel={t("sc.group.by")}
        value={field}
        onChange={setField}
        className="mb-3 max-w-full self-start overflow-x-auto"
        options={GROUP_FIELDS.map((f): { value: GroupField; label: string } => ({ value: f, label: t(`db.filter.${f}` as StringKey) }))}
      />
      <ul className="grid gap-2 md:grid-cols-2">
        {rows.map((row) => (
          <li key={row.value} className="rounded-lg border border-border bg-card p-3 shadow-sm" data-testid="pp-group" data-value={row.value} data-people={row.people}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-medium text-foreground">{groupValueLabel(state, field, row.value, lang)}</p>
              <OptionOnly className="shrink-0">
                <Link to={to(`/schedule?scope=group${field === "department" ? "" : `&field=${field}`}&value=${encodeURIComponent(row.value)}`)} className="shrink-0 text-xs text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                  {t("pp.groups.calendar")}
                </Link>
              </OptionOnly>
            </div>
            <p className="text-xs tabular-nums text-muted-foreground">{t("team.peopleCount", { n: row.people })}</p>
            {row.trainings.length > 0 ? (
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {row.trainings.map((tr) => (
                  <li key={tr.id}><StatusBadge tone="muted" label={tr.title[lang]} /></li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-muted-foreground">{t("pp.groups.noRule")}</p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
};
