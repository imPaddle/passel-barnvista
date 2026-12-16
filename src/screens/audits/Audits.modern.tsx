import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, CheckCircle2, ClipboardCheck, FileSearch, Pencil, Plus, Trash2, Wrench } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { BarList } from "@/components/BarList";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { Field } from "@/components/Field";
import { FilterPill } from "@/components/FilterPill";
import { complianceTone } from "@/components/MeterBar";
import { PageHeader } from "@/components/PageHeader";
import { ProtoLabel } from "@/components/ProtoLabel";
import { SearchInput } from "@/components/SearchInput";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  ANSWER_ORDER,
  addAuditItem,
  auditFormById,
  auditHistory,
  auditPercent,
  auditRows,
  auditScoreBySite,
  auditScoreTrend,
  completeAudit,
  fullName,
  getDomain,
  linkAuditWorkOrder,
  moveAuditItem,
  personById,
  raiseAuditWorkOrder,
  removeAuditItem,
  repeatFails,
  scoreAudit,
  setAuditItemAutoFail,
  setAuditItemText,
  siteById,
  undoAudit,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type AuditAnswer,
  type AuditAnswers,
  type AuditForm,
  type AuditItem,
  type AuditResult,
  type AuditRow,
  type AuditStatus,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDate, useT, type StringKey } from "@/i18n";
import type { StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

const ALL = "all";
const PAGE = 15;
const STATUS_TONE: Record<AuditStatus, StatusTone> = { pastDue: "destructive", due: "warning", upcoming: "muted" };

const dateInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

type Go = (patch: Record<string, string | null>) => void;
const KEYS = ["tab", "audit", "mode", "result", "form", "f", "site"];

/**
 * Audits, Modernized (Chat J; came out of the 2026-12-15 demo). One screen:
 * the audits due at each site, completing one with a running score (on site,
 * or keyed in afterwards from a paper form), a work order from a failed item,
 * editing a form's items, and results over time. Field names are today's
 * (Title, Frequency, Sub Category, Int/Ext, target dates, Not Evaluated, Auto
 * Fail); every audit, site result and score is invented.
 *
 * What is open lives in the URL, so the laptop window and the phone frame
 * stay on the same thing.
 */
export const AuditsModern = () => {
  const state = useDomain();
  const { t } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const go: Go = (patch) => {
    const next = new URLSearchParams();
    for (const key of KEYS) {
      const value = key in patch ? patch[key] : params.get(key);
      if (value) next.set(key, value);
    }
    navigate(to(`/audits?${next.toString()}`));
  };

  const rows = useMemo(() => auditRows(state), [state]);
  const openRow = rows.find((r) => r.target.id === params.get("audit"));
  const result = state.auditResults.find((r) => r.id === params.get("result"));
  const form = auditFormById(state, params.get("form"));

  if (params.get("audit")) {
    return openRow ? (
      <CompleteAudit key={openRow.target.id} row={openRow} paper={params.get("mode") === "paper"} go={go} />
    ) : (
      <>
        <BackLink onClick={() => go({ audit: null, mode: null })}>{t("au.back")}</BackLink>
        <EmptyState icon={<FileSearch className="h-8 w-8" />} message={t("au.notFound")} />
      </>
    );
  }
  if (result) return <ResultPage result={result} go={go} />;
  if (form) return <FormEditor form={form} go={go} />;

  const tab = params.get("tab") === "results" ? "results" : params.get("tab") === "forms" ? "forms" : "list";
  return (
    <div>
      <PageHeader title={t("nav.audits")} />
      <SegmentedSwitch
        size="md"
        ariaLabel={t("au.tabs")}
        value={tab}
        onChange={(v) => go({ tab: v === "list" ? null : v })}
        options={[
          { value: "list", label: t("au.tab.list") },
          { value: "results", label: t("au.tab.results") },
          { value: "forms", label: t("au.tab.forms") },
        ]}
        className="mb-4"
      />
      {tab === "list" ? <AuditList rows={rows} go={go} /> : tab === "results" ? <Results go={go} formId={params.get("f")} siteId={params.get("site")} /> : <Forms go={go} />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// The list: one row per audit and site, with due and past due
// ---------------------------------------------------------------------------

const useLabels = () => {
  const { t } = useT();
  return {
    frequency: (v: string) => (`au.frequency.${v}` in FREQUENCY_KEYS ? t(`au.frequency.${v}` as StringKey) : v),
    intExt: (v: string) => (`au.intExt.${v}` in INT_EXT_KEYS ? t(`au.intExt.${v}` as StringKey) : v),
    category: (v: string) => (`au.category.${v}` in CATEGORY_KEYS ? t(`au.category.${v}` as StringKey) : v),
    sub: (v: string) => (`au.sub.${v}` in SUB_KEYS ? t(`au.sub.${v}` as StringKey) : v),
  };
};
const FREQUENCY_KEYS = { "au.frequency.Weekly": 1, "au.frequency.Monthly": 1, "au.frequency.Quarterly": 1, "au.frequency.Annual": 1 };
const INT_EXT_KEYS = { "au.intExt.Internal": 1, "au.intExt.External": 1, "au.intExt.Internal/External": 1 };
const CATEGORY_KEYS = { "au.category.Protocol": 1, "au.category.Safety": 1, "au.category.Biosecurity": 1 };
const SUB_KEYS = { "au.sub.Facility": 1, "au.sub.Barn Entry": 1, "au.sub.General": 1, "au.sub.Daily Care": 1 };

const ScoreLink = ({ result, go }: { result: AuditResult; go: Go }) => {
  const { t } = useT();
  return (
    <button
      type="button"
      onClick={() => go({ result: result.id })}
      data-testid="au-last-score"
      className="rounded font-medium tabular-nums text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      {t("au.score", { points: result.points, possible: result.possible })}
    </button>
  );
};

const AuditList = ({ rows, go }: { rows: AuditRow[]; go: Go }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const labels = useLabels();
  const [status, setStatus] = useState<AuditStatus | null>(null);
  const [formId, setFormId] = useState(ALL);
  const [query, setQuery] = useState("");
  const [showAll, setShowAll] = useState(false);

  const inForm = rows.filter((r) => formId === ALL || r.form.id === formId).filter((r) => !query.trim() || r.site.name.toLowerCase().includes(query.trim().toLowerCase()));
  const count = (s: AuditStatus) => inForm.filter((r) => r.status === s).length;
  const filtered = inForm.filter((r) => !status || r.status === status);
  const shown = showAll ? filtered : filtered.slice(0, PAGE);

  const columns: DataColumn<AuditRow>[] = [
    {
      key: "title",
      header: t("au.col.title"),
      stackLabel: null,
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block font-medium text-foreground">{r.form.title[lang]}</span>
          <span className="block text-xs text-muted-foreground">{labels.category(r.form.category)} · {labels.sub(r.form.subCategory)}</span>
        </span>
      ),
    },
    { key: "site", header: t("au.col.site"), cell: (r) => r.site.name },
    { key: "frequency", header: t("au.col.frequency"), hideBelow: "lg", cell: (r) => labels.frequency(r.form.frequency) },
    { key: "intExt", header: t("au.col.intExt"), hideBelow: "lg", cell: (r) => labels.intExt(r.form.intExt) },
    {
      key: "last",
      header: t("au.col.last"),
      cell: (r) =>
        r.last ? (
          <span className="flex flex-wrap items-center gap-x-2">
            <span className="text-muted-foreground">{formatDate(r.last.takenDate, lang)}</span>
            <ScoreLink result={r.last} go={go} />
          </span>
        ) : (
          <span className="text-muted-foreground">{t("au.never")}</span>
        ),
    },
    { key: "next", header: t("au.col.next"), cell: (r) => <span className="tabular-nums">{formatDate(r.target.nextTargetDate, lang)}</span> },
    { key: "status", header: t("au.col.status"), cell: (r) => <StatusBadge tone={STATUS_TONE[r.status]} label={t(`au.status.${r.status}` as StringKey)} /> },
    {
      key: "action",
      header: <span className="sr-only">{t("au.start")}</span>,
      stackLabel: null,
      align: "right",
      cell: (r) => (
        <Button size="sm" variant="outline" onClick={() => go({ audit: r.target.id })} data-testid="au-start" data-target={r.target.id}>
          {t("au.start")}
        </Button>
      ),
    },
  ];

  return (
    <section data-testid="au-list">
      <div className="mb-3 flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <FilterPill active={status === "pastDue"} onClick={() => setStatus(status === "pastDue" ? null : "pastDue")} count={count("pastDue")}>
            {t("au.status.pastDue")}
          </FilterPill>
          <FilterPill active={status === "due"} onClick={() => setStatus(status === "due" ? null : "due")} count={count("due")}>
            {t("au.status.due")}
          </FilterPill>
        </div>
        <div className="grid flex-1 gap-2 sm:grid-cols-2 md:ml-auto md:max-w-xl">
          <Select value={formId} onValueChange={setFormId}>
            <SelectTrigger aria-label={t("au.filter.audit")} data-testid="au-filter-form"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t("au.filter.all")}</SelectItem>
              {state.auditForms.map((f) => (
                <SelectItem key={f.id} value={f.id}>{f.title[lang]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <SearchInput value={query} onChange={setQuery} placeholder={t("au.search")} ariaLabel={t("au.search")} />
        </div>
      </div>
      <DataTable
        columns={columns}
        rows={shown}
        getRowKey={(r) => r.target.id}
        mobile="stack"
        minWidth="min-w-[860px]"
        ariaLabel={t("nav.audits")}
        empty={<span data-testid="au-empty">{t("au.empty")}</span>}
        footer={
          filtered.length > PAGE ? (
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-sm text-muted-foreground">
              <span>{t("au.showing", { shown: shown.length, total: filtered.length })}</span>
              <Button variant="outline" size="sm" onClick={() => setShowAll((v) => !v)} data-testid="au-show-all">
                {showAll ? t("au.showFewer") : t("au.showAll", { n: filtered.length })}
              </Button>
            </div>
          ) : undefined
        }
      />
    </section>
  );
};

// ---------------------------------------------------------------------------
// Completing an audit: on site (one item per card) or from paper (a grid)
// ---------------------------------------------------------------------------

const ANSWER_STYLE: Record<AuditAnswer, string> = {
  pass: "border-success bg-success/10 text-success",
  fail: "border-destructive bg-destructive/10 text-destructive",
  notEvaluated: "border-foreground/40 bg-muted text-foreground",
};

const AnswerButtons = ({ value, onChange, n, compact = false }: { value: AuditAnswer | undefined; onChange: (a: AuditAnswer) => void; n: number; compact?: boolean }) => {
  const { t } = useT();
  return (
    <div role="radiogroup" aria-label={t("au.answer.for", { n })} className={cn("grid grid-cols-3 gap-1.5", compact ? "w-36 shrink-0" : "w-full sm:max-w-md")}>
      {ANSWER_ORDER.map((a) => (
        <button
          key={a}
          type="button"
          role="radio"
          aria-checked={value === a}
          aria-label={compact ? t(`au.answer.${a}` as StringKey) : undefined}
          title={compact ? t(`au.answer.${a}` as StringKey) : undefined}
          onClick={() => onChange(a)}
          data-answer={a}
          className={cn(
            "rounded-md border font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.99] motion-reduce:transition-none",
            compact ? "h-8 text-xs" : "min-h-11 px-2 text-sm",
            value === a ? ANSWER_STYLE[a] : "border-border bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {t((compact ? `au.answer.${a}.short` : `au.answer.${a}`) as StringKey)}
        </button>
      ))}
    </div>
  );
};

const WorkOrderChip = ({ workOrderId }: { workOrderId: string }) => {
  const state = useDomain();
  const { t } = useT();
  const to = useScreenTo();
  const wo = state.workOrders.find((w) => w.id === workOrderId);
  if (!wo) return null;
  return (
    <Link
      to={to(`/work-orders?wo=${wo.id}`)}
      data-testid="au-wo-chip"
      className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/50 px-2 py-1 text-xs font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      <Wrench className="h-3.5 w-3.5 text-muted-foreground" aria-hidden />
      {t("au.raised", { number: wo.number })}
    </Link>
  );
};

const CompleteAudit = ({ row, paper, go }: { row: AuditRow; paper: boolean; go: Go }) => {
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const { form, site, target } = row;
  const today = dateInput(Date.now());
  const [answers, setAnswers] = useState<AuditAnswers>({});
  const [takenDate, setTakenDate] = useState(today);
  const score = scoreAudit(form, answers);
  const left = score.total - score.answered;

  const setAnswer = (itemId: string, answer: AuditAnswer) => setAnswers((a) => ({ ...a, [itemId]: { ...a[itemId], answer } }));
  const setNotes = (itemId: string, notes: string) => setAnswers((a) => ({ ...a, [itemId]: { answer: a[itemId]?.answer ?? "fail", ...a[itemId], notes } }));

  const raise = (item: AuditItem) => {
    let id = "";
    updateDomain((s) => {
      const out = raiseAuditWorkOrder(s, form, site.id, item, answers[item.id]?.notes ?? "", viewer);
      id = out.id;
      return out.state;
    });
    setAnswers((a) => ({ ...a, [item.id]: { ...a[item.id], answer: "fail", workOrderId: id } }));
    toast.success(t("au.raised.toast", { number: getDomain().workOrders.find((w) => w.id === id)?.number ?? "" }));
  };

  const save = () => {
    if (left > 0 || !takenDate || takenDate > today) return;
    let id = "";
    updateDomain((s) => {
      const out = completeAudit(s, { targetId: target.id, takenDate, answers, fromPaper: paper }, viewer);
      id = out.id;
      return out.state;
    });
    toast.success(t("au.saved.toast", { points: score.points, possible: score.possible }), {
      action: { label: t("wo.undo"), onClick: () => updateDomain((s) => undoAudit(s, id, target)) },
    });
    go({ audit: null, mode: null, result: id });
  };

  return (
    <div data-testid="au-complete" className="pb-24">
      <BackLink onClick={() => go({ audit: null, mode: null })}>{t("au.back")}</BackLink>
      <PageHeader title={form.title[lang]} subtitle={`${site.name} · ${t("au.target", { date: formatDate(target.nextTargetDate, lang) })}`} />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <SegmentedSwitch
          size="md"
          ariaLabel={t("au.mode")}
          value={paper ? "paper" : "screen"}
          onChange={(v) => go({ mode: v === "paper" ? "paper" : null })}
          options={[
            { value: "screen", label: t("au.mode.screen") },
            { value: "paper", label: t("au.mode.paper") },
          ]}
        />
        {paper && <ProtoLabel kind="decision" />}
      </div>

      {paper ? (
        <Card className="p-4" data-testid="au-paper">
          <div className="mb-3 flex flex-wrap items-end gap-3">
            <Field label={t("au.takenDate")} htmlFor="au-taken" className="w-44">
              <Input id="au-taken" type="date" value={takenDate} max={today} onChange={(e) => setTakenDate(e.target.value)} data-testid="au-taken" />
            </Field>
            <Button
              variant="outline"
              size="sm"
              className="mb-0.5"
              onClick={() => setAnswers((a) => Object.fromEntries(form.items.map((i) => [i.id, a[i.id]?.answer ? a[i.id] : { ...a[i.id], answer: "pass" as AuditAnswer }])))}
              data-testid="au-all-pass"
            >
              <CheckCircle2 aria-hidden />
              {t("au.allPass")}
            </Button>
          </div>
          <ol className="divide-y divide-border">
            {form.items.map((item, i) => {
              const a = answers[item.id];
              return (
                <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2" data-testid="au-item" data-item={item.id}>
                  <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                  <span className="min-w-0 flex-1 basis-40 text-sm text-foreground">
                    {item.text[lang]}
                    {item.autoFail && <StatusBadge tone="destructive" label={t("au.autoFail")} className="ml-2 align-middle" />}
                  </span>
                  <AnswerButtons compact value={a?.answer} onChange={(v) => setAnswer(item.id, v)} n={i + 1} />
                  {a?.answer === "fail" && (
                    <span className="flex w-full flex-wrap items-center gap-2 pl-8">
                      <Input value={a.notes ?? ""} onChange={(e) => setNotes(item.id, e.target.value)} placeholder={t("au.notes")} aria-label={t("au.notes.for", { n: i + 1 })} className="h-8 min-w-0 flex-1 basis-40 text-sm" />
                      {a.workOrderId ? (
                        <WorkOrderChip workOrderId={a.workOrderId} />
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => raise(item)} data-testid="au-raise">
                          <Wrench aria-hidden />
                          {t("au.raise")}
                        </Button>
                      )}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </Card>
      ) : (
        <ol className="space-y-3" data-testid="au-onsite">
          {form.items.map((item, i) => {
            const a = answers[item.id];
            return (
              <li key={item.id} data-testid="au-item" data-item={item.id}>
                <Card className={cn("p-4 transition-colors motion-reduce:transition-none", a?.answer === "fail" && "border-destructive/40")}>
                  <p className="mb-3 flex items-start gap-2 text-base font-medium text-foreground text-balance">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1">{item.text[lang]}</span>
                    {item.autoFail && <StatusBadge tone="destructive" label={t("au.autoFail")} />}
                  </p>
                  <AnswerButtons value={a?.answer} onChange={(v) => setAnswer(item.id, v)} n={i + 1} />
                  {a?.answer === "fail" && (
                    <div className="mt-3 flex flex-wrap items-center gap-2 animate-in fade-in duration-200 motion-reduce:animate-none">
                      <Input value={a.notes ?? ""} onChange={(e) => setNotes(item.id, e.target.value)} placeholder={t("au.notes")} aria-label={t("au.notes.for", { n: i + 1 })} className="min-w-0 flex-1 basis-48" />
                      {a.workOrderId ? (
                        <WorkOrderChip workOrderId={a.workOrderId} />
                      ) : (
                        <Button variant="outline" onClick={() => raise(item)} data-testid="au-raise">
                          <Wrench aria-hidden />
                          {t("au.raise")}
                        </Button>
                      )}
                    </div>
                  )}
                </Card>
              </li>
            );
          })}
        </ol>
      )}

      {/* The running score stays in view while the items scroll. */}
      <div className="sticky bottom-16 z-10 mt-4 lg:bottom-4" data-testid="au-scorebar">
        <Card className="flex flex-wrap items-center gap-x-5 gap-y-2 border-brand/30 p-3 shadow-md sm:p-4">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{t("au.running")}</p>
            <p className="text-2xl font-medium tracking-tight tabular-nums text-foreground" data-testid="au-score">
              {score.points}/{score.possible}
              <span className="ml-2 text-base text-muted-foreground">{score.percent}%</span>
            </p>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-muted-foreground" data-testid="au-answered">{t("au.answered", { n: score.answered, total: score.total })}</p>
            {score.autoFailed && <StatusBadge tone="destructive" label={t("au.autoFail")} className="mt-1" />}
          </div>
          <Button onClick={save} disabled={left > 0 || !takenDate || takenDate > today} data-testid="au-save">
            {left > 0 ? t("au.save.left", { n: left }) : t("au.save")}
          </Button>
        </Card>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// A saved result
// ---------------------------------------------------------------------------

const ResultPage = ({ result, go }: { result: AuditResult; go: Go }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const form = auditFormById(state, result.formId);
  const site = siteById(state, result.siteId);
  const by = personById(state, result.enteredById);
  const history = auditHistory(state, result.formId, result.siteId);
  const items = form?.items.filter((i) => result.answers[i.id]) ?? [];
  const failed = items.filter((i) => result.answers[i.id].answer === "fail");

  const raise = (item: AuditItem) => {
    if (!form) return;
    let id = "";
    updateDomain((s) => {
      const out = raiseAuditWorkOrder(s, form, result.siteId, item, result.answers[item.id]?.notes ?? "", viewer);
      id = out.id;
      return linkAuditWorkOrder(out.state, result.id, item.id, id);
    });
    toast.success(t("au.raised.toast", { number: getDomain().workOrders.find((w) => w.id === id)?.number ?? "" }));
  };

  return (
    <div data-testid="au-result">
      <BackLink onClick={() => go({ result: null })}>{t("au.back")}</BackLink>
      <PageHeader title={form?.title[lang] ?? ""} subtitle={`${site?.name ?? ""} · ${t("au.result.taken", { date: formatDate(result.takenDate, lang, true) })}`} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center gap-x-6 gap-y-2 p-5">
            <p className="text-4xl font-medium tracking-tight tabular-nums text-foreground" data-testid="au-result-score">
              {result.points}/{result.possible}
              <span className="ml-2 text-xl text-muted-foreground">{auditPercent(result)}%</span>
            </p>
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              {result.autoFailed && <StatusBadge tone="destructive" label={t("au.autoFail")} />}
              {result.fromPaper && <StatusBadge tone="muted" label={t("au.result.paper")} />}
              {by && <span className="text-sm text-muted-foreground">{t("au.result.by", { who: fullName(by) })}</span>}
            </div>
          </Card>

          <Card className="p-5">
            <SectionHeader>{t("au.result.failed")}</SectionHeader>
            {failed.length === 0 ? (
              <p className="text-sm text-muted-foreground">{t("au.result.noFails")}</p>
            ) : (
              <ul className="divide-y divide-border" data-testid="au-result-failed">
                {failed.map((item) => {
                  const a = result.answers[item.id];
                  return (
                    <li key={item.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2.5">
                      <span className="min-w-0 flex-1 basis-48">
                        <span className="block text-sm font-medium text-foreground">
                          {item.text[lang]}
                          {item.autoFail && <StatusBadge tone="destructive" label={t("au.autoFail")} className="ml-2 align-middle" />}
                        </span>
                        {a.notes && <span className="block text-xs text-muted-foreground">{a.notes}</span>}
                      </span>
                      {a.workOrderId ? (
                        <WorkOrderChip workOrderId={a.workOrderId} />
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => raise(item)} data-testid="au-raise">
                          <Wrench aria-hidden />
                          {t("au.raise")}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <SectionHeader>{t("au.result.allItems")}</SectionHeader>
            <ol className="divide-y divide-border">
              {items.map((item, i) => {
                const a = result.answers[item.id].answer;
                return (
                  <li key={item.id} className="flex items-center gap-3 py-2 text-sm">
                    <span className="w-5 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{i + 1}</span>
                    <span className="min-w-0 flex-1 text-foreground">{item.text[lang]}</span>
                    <StatusBadge tone={a === "pass" ? "success" : a === "fail" ? "destructive" : "muted"} label={t(`au.answer.${a}` as StringKey)} />
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>

        <Card className="self-start p-5">
          <SectionHeader>{t("au.result.history")}</SectionHeader>
          <ul className="divide-y divide-border" data-testid="au-history">
            {history.map((r) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => go({ result: r.id })}
                  aria-current={r.id === result.id ? "true" : undefined}
                  className={cn(
                    "flex w-full items-center justify-between gap-3 rounded px-1 py-2 text-left text-sm hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                    r.id === result.id && "font-medium",
                  )}
                >
                  <span className="text-foreground">{formatDate(r.takenDate, lang, true)}</span>
                  <span className="tabular-nums text-muted-foreground">{r.points}/{r.possible}</span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Forms: an admin edits an audit's items
// ---------------------------------------------------------------------------

const Forms = ({ go }: { go: Go }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const labels = useLabels();
  return (
    <ul className="grid gap-3 md:grid-cols-2" data-testid="au-forms">
      {state.auditForms.map((f) => (
        <li key={f.id}>
          <Card className="flex h-full flex-col gap-3 p-4">
            <div className="min-w-0">
              <p className="font-medium text-foreground">{f.title[lang]}</p>
              <p className="text-sm text-muted-foreground">{f.description[lang]}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <StatusBadge tone="muted" label={labels.frequency(f.frequency)} />
              <StatusBadge tone="muted" label={labels.intExt(f.intExt)} />
              <StatusBadge tone="muted" label={labels.sub(f.subCategory)} />
            </div>
            <div className="mt-auto flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {t("au.forms.items", { n: f.items.length })} · {t("au.forms.sites", { n: state.auditTargets.filter((x) => x.formId === f.id).length })}
              </span>
              <Button size="sm" variant="outline" onClick={() => go({ form: f.id })} data-testid="au-edit-form" data-form={f.id}>
                <Pencil aria-hidden />
                {t("au.forms.edit")}
              </Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
};

const FormEditor = ({ form, go }: { form: AuditForm; go: Go }) => {
  const { t, lang } = useT();
  const labels = useLabels();
  const [text, setText] = useState("");
  const add = () => {
    if (!text.trim()) return;
    updateDomain((s) => addAuditItem(s, form.id, text.trim()));
    setText("");
  };
  const iconButton =
    "flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 disabled:opacity-30";

  return (
    <div data-testid="au-form-editor">
      <BackLink onClick={() => go({ form: null, tab: "forms" })}>{t("au.form.back")}</BackLink>
      <PageHeader title={form.title[lang]} subtitle={`${labels.frequency(form.frequency)} · ${labels.intExt(form.intExt)} · ${labels.sub(form.subCategory)}`} />
      <Card className="max-w-3xl p-4">
        <ol className="space-y-2">
          {form.items.map((item, i) => (
            <li key={item.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card p-2" data-testid="au-form-item">
              <span className="w-6 shrink-0 text-center text-xs tabular-nums text-muted-foreground">{i + 1}</span>
              <Input
                value={item.text[lang]}
                onChange={(e) => updateDomain((s) => setAuditItemText(s, form.id, item.id, lang, e.target.value))}
                aria-label={t("au.form.item", { n: i + 1 })}
                className="min-w-0 flex-1 basis-48"
              />
              <label className="flex shrink-0 items-center gap-2 text-xs font-medium text-muted-foreground">
                <Switch checked={item.autoFail} onCheckedChange={(on) => updateDomain((s) => setAuditItemAutoFail(s, form.id, item.id, on))} />
                {t("au.autoFail")}
              </label>
              <span className="flex shrink-0">
                <button type="button" className={iconButton} disabled={i === 0} onClick={() => updateDomain((s) => moveAuditItem(s, form.id, item.id, -1))} aria-label={t("au.form.up", { n: i + 1 })}>
                  <ArrowUp className="h-4 w-4" aria-hidden />
                </button>
                <button type="button" className={iconButton} disabled={i === form.items.length - 1} onClick={() => updateDomain((s) => moveAuditItem(s, form.id, item.id, 1))} aria-label={t("au.form.down", { n: i + 1 })}>
                  <ArrowDown className="h-4 w-4" aria-hidden />
                </button>
                <button type="button" className={iconButton} onClick={() => updateDomain((s) => removeAuditItem(s, form.id, item.id))} aria-label={t("au.form.remove", { n: i + 1 })} data-testid="au-form-remove">
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ol>
        <form
          className="mt-3 flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t("au.form.new")} aria-label={t("au.form.new")} className="min-w-0 flex-1 basis-48" data-testid="au-form-new" />
          <Button type="submit" disabled={!text.trim()} data-testid="au-form-add">
            <Plus aria-hidden />
            {t("au.form.add")}
          </Button>
        </form>
      </Card>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Results over time
// ---------------------------------------------------------------------------

const Results = ({ go, formId, siteId }: { go: Go; formId: string | null; siteId: string | null }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const form = auditFormById(state, formId) ?? state.auditForms[0];
  const sites = useMemo(() => {
    const ids = new Set(state.auditTargets.filter((x) => x.formId === form?.id).map((x) => x.siteId));
    return state.sites.filter((s) => ids.has(s.id));
  }, [state, form]);
  const site = sites.find((s) => s.id === siteId) ?? null;

  const trend = useMemo(() => (form ? auditScoreTrend(state, form.id, site?.id ?? null) : []), [state, form, site]);
  const repeats = useMemo(() => (form ? repeatFails(state, form.id, site?.id ?? null).slice(0, 6) : []), [state, form, site]);
  const bySite = useMemo(() => (form ? auditScoreBySite(state, form.id).slice(0, 6) : []), [state, form]);
  const latest = trend[trend.length - 1];
  const monthName = (month: string) => {
    const [y, m] = month.split("-").map(Number);
    return new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "short" }).format(new Date(y, m - 1, 1));
  };
  if (!form) return <EmptyState icon={<ClipboardCheck className="h-8 w-8" />} message={t("au.results.empty")} />;

  return (
    <section data-testid="au-results">
      <div className="mb-4 grid gap-2 sm:grid-cols-2 md:max-w-xl">
        <Select value={form.id} onValueChange={(v) => go({ f: v, site: null })}>
          <SelectTrigger aria-label={t("au.filter.audit")} data-testid="au-results-form"><SelectValue /></SelectTrigger>
          <SelectContent>
            {state.auditForms.map((f) => (
              <SelectItem key={f.id} value={f.id}>{f.title[lang]}</SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={site?.id ?? ALL} onValueChange={(v) => go({ site: v === ALL ? null : v })}>
          <SelectTrigger aria-label={t("au.col.site")} data-testid="au-results-site"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>{t("au.filter.allSites")}</SelectItem>
            {sites.map((s) => (
              <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5" data-testid="au-trend">
          <SectionHeader>{t("au.results.trend")}</SectionHeader>
          {latest ? (
            <div className="flex flex-wrap items-end gap-x-8 gap-y-4">
              <p className="text-4xl font-medium tracking-tight tabular-nums text-foreground">{latest.score}%</p>
              <ol className="flex flex-1 items-end gap-2" aria-label={t("au.results.trend")}>
                {trend.map((m) => (
                  <li key={m.month} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${monthName(m.month)}: ${m.score}%`}>
                    <span className="text-[11px] tabular-nums text-muted-foreground">{m.score}</span>
                    <span className="flex h-20 w-full max-w-[28px] items-end">
                      <span className={cn("w-full rounded-t", m === latest ? "bg-brand" : "bg-brand/40")} style={{ height: `${m.score}%` }} />
                    </span>
                    <span className="text-[11px] text-muted-foreground">{monthName(m.month)}</span>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p className="py-6 text-center text-sm text-muted-foreground">{t("au.results.empty")}</p>
          )}
        </Card>

        {!site && (
          <Card className="p-5" data-testid="au-by-site">
            <SectionHeader>{t("au.results.bySite")}</SectionHeader>
            {bySite.length ? (
              <BarList
                rows={bySite.map((r) => ({
                  key: r.site.id,
                  label: r.site.name,
                  detail: t("au.results.bySite.audits", { n: r.audits }),
                  value: r.score,
                  valueLabel: `${r.score}%`,
                  tone: complianceTone(r.score),
                  ariaLabel: `${r.site.name}: ${r.score}%`,
                }))}
              />
            ) : (
              <p className="py-6 text-center text-sm text-muted-foreground">{t("au.results.empty")}</p>
            )}
          </Card>
        )}

        <Card className="p-5 lg:col-span-2" data-testid="au-repeat">
          <div className="mb-2 flex flex-wrap items-baseline gap-x-3">
            <SectionHeader className="mb-0">{t("au.results.repeat")}</SectionHeader>
            <span className="text-xs text-muted-foreground">{t("au.results.repeat.sub")}</span>
          </div>
          {repeats.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">{t("au.results.repeat.empty")}</p>
          ) : (
            <ul className="divide-y divide-border">
              <li className="hidden grid-cols-[minmax(0,1fr)_5rem_5rem] gap-3 pb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground sm:grid">
                <span>{t("au.results.repeat.item")}</span>
                <span className="text-right">{t("au.results.repeat.sites")}</span>
                <span className="text-right">{t("au.results.repeat.times")}</span>
              </li>
              {repeats.map((r) => (
                <li key={r.item.id} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-start gap-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_5rem_5rem]" data-testid="au-repeat-row">
                  <span className="min-w-0">
                    <span className="block text-sm font-medium text-foreground">{r.item.text[lang]}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {r.sites.slice(0, 4).map((s) => s.name).join(", ")}
                      {r.sites.length > 4 && ` ${t("au.results.repeat.more", { n: r.sites.length - 4 })}`}
                    </span>
                  </span>
                  <span className="text-right text-sm font-medium tabular-nums text-foreground" title={t("au.results.repeat.sites")}>{r.sites.length}</span>
                  <span className="text-right text-sm tabular-nums text-muted-foreground" title={t("au.results.repeat.times")}>{r.times}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
};
