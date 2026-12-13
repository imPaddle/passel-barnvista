import { useOptions } from "@/demo/useOptions";
import { useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { AlertTriangle, CalendarDays, CheckCircle2, GraduationCap, Pencil, RefreshCw, UserPlus, Users } from "lucide-react";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { EmptyState } from "@/components/EmptyState";
import { MeterBar } from "@/components/MeterBar";
import { ProtoLabel } from "@/components/ProtoLabel";
import { PageHeader } from "@/components/PageHeader";
import { PersonPicker } from "@/components/PersonPicker";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  EXPIRATION_OPTIONS,
  GROUP_FIELDS,
  HORIZON_MONTHS,
  ONBOARDING_OPTIONS,
  PERSONA_IDS,
  applySpread,
  busiestCategoryPeriod,
  fullName,
  getDomain,
  groupPlan,
  groupValues,
  monthStart,
  onboardingPeople,
  periodOf,
  personPlan,
  planMonths,
  scheduleRules,
  setExpirationDays,
  setOnboardingDays,
  siteById,
  spreadMoves,
  updateDomain,
  useDomain,
  type Cadence,
  type DemoState,
  type GroupField,
  type GroupRule,
  type Lang,
  type PersonPlan,
  type PlanItem,
  type ScheduleRule,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, departmentLabel, formatDate, formatMonth, groupValueLabel, jobTitleLabel, useDueLabel, useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

type Tab = "calendar" | "rules" | "onboarding";
type Scope = "person" | "group";

const PARAMS = ["tab", "scope", "person", "field", "value", "cadence"] as const;

/**
 * Schedule, Modernized (spec 4.3): who gets which training and when it comes
 * due. Three tabs: the twelve-month calendar that auto-spread produces, for one
 * person or a group; the rule on each training (who, and how long the
 * certification lasts); and the people inside the onboarding window.
 *
 * What is open (tab, person or group, cadence) lives in the URL, so the laptop
 * window and the phone frame stay on the same thing.
 */
export const ScheduleModern = () => {
  const state = useDomain();
  const { t } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const requested = params.get("tab");
  // Base quote: the rules only (who is assigned, the onboarding window, expiration,
  // auto-spread as a rule). The calendars with Apply and the onboarding list are options.
  const options = useOptions();
  const tab: Tab = !options ? "rules" : requested === "rules" || requested === "onboarding" ? requested : "calendar";

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const key of PARAMS) {
      const value = key in patch ? patch[key] : params.get(key);
      if (value) next.set(key, value);
    }
    navigate(to(`/schedule?${next.toString()}`));
  };

  const onboardingCount = useMemo(() => onboardingPeople(state).length, [state]);

  return (
    <div>
      <PageHeader title={t("nav.schedule")} subtitle={t("sc.subtitle")} />
      {options && <SegmentedSwitch
        size="md"
        ariaLabel={t("sc.tabs")}
        value={tab}
        onChange={(v) => go({ tab: v === "calendar" ? null : v })}
        className="mb-4 max-w-full self-start overflow-x-auto"
        options={[
          { value: "calendar" as const, label: `${t("sc.tab.calendar")} · ${t("proto.option")}`, icon: <CalendarDays className="h-3.5 w-3.5" aria-hidden /> },
          { value: "rules" as const, label: t("sc.tab.rules"), icon: <GraduationCap className="h-3.5 w-3.5" aria-hidden /> },
          { value: "onboarding" as const, label: `${t("sc.tab.onboarding")} (${onboardingCount}) · ${t("proto.option")}`, icon: <UserPlus className="h-3.5 w-3.5" aria-hidden /> },
        ]}
      />}
      {tab === "calendar" ? <CalendarTab params={params} go={go} /> : tab === "rules" ? <RulesTab /> : <OnboardingTab />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------------

const CalendarTab = ({ params, go }: { params: URLSearchParams; go: (patch: Record<string, string | null>) => void }) => {
  const state = useDomain();
  const { t } = useT();

  const scope: Scope = params.get("scope") === "group" ? "group" : "person";
  const saved = state.settings.spreadCadence;
  const cadence: Cadence = params.get("cadence") === "quarter" ? "quarter" : params.get("cadence") === "month" ? "month" : saved;

  const moves = useMemo(() => spreadMoves(state, cadence), [state, cadence]);
  const movedPeople = new Set(moves.map((m) => m.personId)).size;
  const matches = cadence === saved && moves.length === 0;

  const apply = () => {
    const before = getDomain();
    const count = moves.length;
    updateDomain((s) => applySpread(s, cadence));
    go({ cadence: null });
    toast.success(count === 1 ? t("sc.apply.toast.one") : t("sc.apply.toast", { n: count }), {
      action: {
        label: t("wo.undo"),
        // Puts the due dates and the cadence back as they were; nothing else is touched.
        onClick: () => {
          const dates = new Map(before.assignments.map((a) => [a.id, a.dueDate]));
          updateDomain((s) => ({
            ...s,
            settings: { ...s.settings, spreadCadence: before.settings.spreadCadence },
            assignments: s.assignments.map((a) => (dates.has(a.id) && dates.get(a.id) !== a.dueDate ? { ...a, dueDate: dates.get(a.id)! } : a)),
          }));
        },
      },
    });
  };

  return (
    <div data-testid="sc-calendar" data-cadence={cadence} data-scope={scope}>
      <div className="mb-4 grid gap-3 lg:grid-cols-[auto_1fr_auto] lg:items-end">
        <div>
          <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("sc.scope")}</p>
          <SegmentedSwitch
            size="md"
            ariaLabel={t("sc.scope")}
            value={scope}
            onChange={(v) => go({ scope: v === "person" ? null : v })}
            options={[
              { value: "person" as const, label: t("sc.scope.person") },
              { value: "group" as const, label: t("sc.scope.group") },
            ]}
          />
        </div>
        <div className="min-w-0">{scope === "person" ? <PersonControl params={params} go={go} /> : <GroupControl params={params} go={go} />}</div>
        <div>
          <p className="mb-1 flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            {t("sc.cadence")}
            <ProtoLabel kind="newService" className="normal-case tracking-normal" />
          </p>
          <SegmentedSwitch
            size="md"
            ariaLabel={t("sc.cadence")}
            value={cadence}
            onChange={(v) => go({ cadence: v === saved ? null : v })}
            options={[
              { value: "month" as const, label: t("sc.cadence.month") },
              { value: "quarter" as const, label: t("sc.cadence.quarter") },
            ]}
          />
        </div>
      </div>

      {/* Does the plan match the stored due dates? */}
      {matches ? (
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-sm text-foreground" data-testid="sc-matches">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <span>{t(cadence === "month" ? "sc.matches.month" : "sc.matches.quarter")}</span>
        </p>
      ) : (
        <div className="mb-4 flex flex-col gap-3 rounded-lg border border-warning/40 bg-warning/10 p-3 sm:flex-row sm:items-center" data-testid="sc-pending" data-moves={moves.length}>
          <p className="flex min-w-0 flex-1 items-start gap-2 text-sm text-foreground">
            <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
            <span>
              {moves.length === 0
                ? t(cadence === "month" ? "sc.pending.none.month" : "sc.pending.none.quarter")
                : t(cadence === "month" ? "sc.pending.month" : "sc.pending.quarter", { n: moves.length, people: movedPeople })}
            </span>
          </p>
          <Button onClick={apply} className="shrink-0" data-testid="sc-apply">
            {t(cadence === "month" ? "sc.apply.month" : "sc.apply.quarter")}
          </Button>
        </div>
      )}

      {scope === "person" ? <PersonCalendar params={params} cadence={cadence} /> : <GroupCalendar params={params} cadence={cadence} />}

    </div>
  );
};

const usePickedPerson = (params: URLSearchParams) => {
  const state = useDomain();
  const active = useMemo(() => state.people.filter((p) => p.status === "active").sort((a, b) => a.lastName.localeCompare(b.lastName) || a.firstName.localeCompare(b.firstName)), [state.people]);
  const picked = active.find((p) => p.id === params.get("person")) ?? active.find((p) => p.id === PERSONA_IDS.employee) ?? active[0];
  return { active, picked };
};

const PersonControl = ({ params, go }: { params: URLSearchParams; go: (patch: Record<string, string | null>) => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const { active, picked } = usePickedPerson(params);
  return (
    <div className="lg:max-w-sm">
      <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("sc.person")}</p>
      <PersonPicker
        testId="sc-person"
        ariaLabel={t("sc.person")}
        value={picked?.id ?? null}
        onChange={(id) => go({ person: id })}
        placeholder={t("sc.person")}
        searchPlaceholder={t("sc.person.search")}
        emptyLabel={t("sc.person.empty")}
        options={active.map((p) => {
          const site = siteById(state, p.siteId)?.name ?? "";
          return { id: p.id, name: fullName(p), detail: `${jobTitleLabel(p.jobTitle, lang)} · ${site}`, keywords: `${site} ${p.jobTitle} ${p.department}` };
        })}
      />
    </div>
  );
};

const usePickedGroup = (params: URLSearchParams) => {
  const state = useDomain();
  const requested = params.get("field") as GroupField | null;
  const field: GroupField = requested && GROUP_FIELDS.includes(requested) ? requested : "department";
  const values = useMemo(() => groupValues(state, field).sort((a, b) => b.people.length - a.people.length), [state, field]);
  const picked = values.find((v) => v.value === params.get("value")) ?? values[0];
  return { field, values, picked };
};

const GroupControl = ({ params, go }: { params: URLSearchParams; go: (patch: Record<string, string | null>) => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const { field, values, picked } = usePickedGroup(params);
  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:max-w-xl">
      <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {t("sc.group.by")}
        <Select value={field} onValueChange={(v) => go({ field: v === "department" ? null : v, value: null })}>
          <SelectTrigger className="mt-1 normal-case tracking-normal" data-testid="sc-group-field"><SelectValue /></SelectTrigger>
          <SelectContent>
            {GROUP_FIELDS.map((f) => (
              <SelectItem key={f} value={f}>{t(`db.filter.${f}` as StringKey)}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
      <label className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {t("sc.group.which")}
        <Select value={picked?.value ?? ""} onValueChange={(v) => go({ value: v })}>
          <SelectTrigger className="mt-1 normal-case tracking-normal" data-testid="sc-group-value"><SelectValue /></SelectTrigger>
          <SelectContent>
            {values.map((v) => (
              <SelectItem key={v.value} value={v.value}>
                {groupValueLabel(state, field, v.value, lang)} · {v.people.length}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </label>
    </div>
  );
};

/** Months grouped into the periods of the cadence: one per month, or the calendar quarters the twelve months fall in. */
const usePeriods = (cadence: Cadence) =>
  useMemo(() => {
    const months = planMonths();
    const groups: { period: number; months: number[] }[] = [];
    for (const m of months) {
      const period = periodOf(m, cadence);
      const last = groups[groups.length - 1];
      if (last && last.period === period) last.months.push(m);
      else groups.push({ period, months: [m] });
    }
    return { months, groups };
  }, [cadence]);

const quarterLabel = (period: number, lang: Lang) => `${lang === "es" ? "T" : "Q"}${(period % 4) + 1} ${Math.floor(period / 4)}`;

const PersonCalendar = ({ params, cadence }: { params: URLSearchParams; cadence: Cadence }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const dueLabel = useDueLabel();
  const { picked } = usePickedPerson(params);
  const plan: PersonPlan | null = useMemo(() => (picked ? personPlan(state, picked, cadence) : null), [state, picked, cadence]);
  const { months, groups } = usePeriods(cadence);

  if (!picked || !plan) return <EmptyState icon={<Users className="h-8 w-8" />} message={t("sc.person.empty")} />;

  const busiest = busiestCategoryPeriod(plan, cadence);
  const spreadItems = plan.items.filter((i) => i.kind !== "onboarding");
  const site = siteById(state, picked.siteId)?.name ?? "";

  return (
    <div data-testid="sc-person-plan" data-person={picked.id} data-busiest={busiest} data-items={plan.items.length}>
      <Card className="mb-3 p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-heading text-lg text-foreground">{fullName(picked)}</p>
          <p className="text-sm text-muted-foreground">{jobTitleLabel(picked.jobTitle, lang)} · {site} · {departmentLabel(picked.department, lang)}</p>
        </div>
        {plan.onboarding && plan.onboardingDue && (
          <p className="mt-2 flex items-start gap-2 text-sm text-foreground" data-testid="sc-onboarding-note">
            <UserPlus className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
            <span>{t("sc.person.onboarding", { n: state.settings.onboardingDays, date: formatDate(plan.onboardingDue, lang, true) })}</span>
          </p>
        )}
        {plan.pastDue.length > 0 && (
          <div className="mt-2 flex items-start gap-2 text-sm" data-testid="sc-pastdue">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
            <div>
              <p className="text-foreground">{plan.pastDue.length === 1 ? t("sc.pastDue.one") : t("sc.pastDue.many", { n: plan.pastDue.length })}</p>
              <ul className="mt-1 flex flex-wrap gap-1.5">
                {plan.pastDue.map(({ assignment, training }) => (
                  <li key={assignment.id}>
                    <StatusBadge tone="destructive" label={`${training.title[lang]} · ${dueLabel(assignment.dueDate)}`} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}
        {!plan.onboarding && spreadItems.length > 0 && (
          <p className={cn("mt-2 flex items-start gap-2 text-sm", busiest <= 1 ? "text-foreground" : "text-destructive")} data-testid="sc-check">
            {busiest <= 1 ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
            <span>{busiest <= 1 ? t(cadence === "month" ? "sc.check.ok.month" : "sc.check.ok.quarter") : t("sc.check.crowded")}</span>
          </p>
        )}
      </Card>

      {plan.items.length === 0 ? (
        <EmptyState icon={<CalendarDays className="h-8 w-8" />} title={t("sc.empty.title")} message={t("sc.empty.body", { n: HORIZON_MONTHS })} />
      ) : (
        <div className="space-y-4">
          {cadence === "month" ? (
            <ol className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {months.map((m) => (
                <MonthCard key={m} month={m} first={m === months[0]} items={plan.items.filter((i) => i.month === m)} />
              ))}
            </ol>
          ) : (
            groups.map((group) => (
              <section key={group.period} aria-label={quarterLabel(group.period, lang)} data-testid="sc-quarter">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">{quarterLabel(group.period, lang)}</p>
                <ol className="grid gap-2 sm:grid-cols-3">
                  {group.months.map((m) => (
                    <MonthCard key={m} month={m} first={m === months[0]} items={plan.items.filter((i) => i.month === m)} />
                  ))}
                </ol>
              </section>
            ))
          )}
        </div>
      )}
      {plan.beyond > 0 && <p className="mt-3 text-xs text-muted-foreground">{plan.beyond === 1 ? t("sc.beyond.one") : t("sc.beyond.many", { n: plan.beyond })}</p>}
    </div>
  );
};

const KIND_TONE = { assigned: "brand", renewal: "muted", onboarding: "info" } as const;

const MonthCard = ({ month, first, items }: { month: number; first: boolean; items: PlanItem[] }) => {
  const { t, lang } = useT();
  return (
    <li
      data-testid="sc-month"
      data-month={month}
      data-count={items.length}
      className={cn("rounded-lg border bg-card p-3", first ? "border-brand/50" : "border-border", items.length === 0 && "bg-muted/30")}
    >
      <p className="flex items-center justify-between gap-2 text-sm font-medium capitalize text-foreground">
        {formatMonth(monthStart(month), lang)}
        {first && <span className="text-[10px] font-medium uppercase tracking-wider text-brand">{t("sc.thisMonth")}</span>}
      </p>
      {items.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">{t("sc.month.none")}</p>
      ) : (
        <ul className="mt-2 space-y-2">
          {items.map((item) => (
            <li key={item.key} data-testid="sc-item" data-training={item.training.id} data-kind={item.kind} data-category={item.training.category} data-moved={item.moved ? "1" : "0"} className="rounded-md border border-border bg-background p-2">
              <p className="text-sm text-foreground">{item.training.title[lang]}</p>
              <p className="mt-1 flex flex-wrap items-center gap-1.5">
                <StatusBadge tone="muted" label={categoryLabel(item.training.category, lang)} />
                <StatusBadge tone={KIND_TONE[item.kind]} label={t(`sc.kind.${item.kind}` as StringKey)} />
              </p>
              <p className="mt-1 text-xs tabular-nums text-muted-foreground">
                {t(item.kind === "renewal" ? "sc.item.renewBy" : "sc.item.due", { date: formatDate(item.date, lang) })}
              </p>
              {item.moved && (
                <p className="mt-0.5 text-xs tabular-nums text-warning">
                  {t(item.kind === "renewal" ? "sc.item.movedRenewal" : "sc.item.moved", { date: formatDate(item.naturalDate, lang) })}
                </p>
              )}
              {!item.moved && item.pinned && item.kind === "assigned" && <p className="mt-0.5 text-xs text-muted-foreground">{t("sc.item.pinned")}</p>}
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

/** Shading for a cell of the group table: five steps of the brand color, and every figure in text. */
const SHADE = ["", "bg-brand/10", "bg-brand/20", "bg-brand/30", "bg-brand/50 text-brand-foreground", "bg-brand/70 text-brand-foreground"];
const shade = (n: number, max: number) => (n === 0 || max === 0 ? "" : SHADE[Math.max(1, Math.ceil((n / max) * 5))]);

const GroupCalendar = ({ params, cadence }: { params: URLSearchParams; cadence: Cadence }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const { field, picked } = usePickedGroup(params);
  const plan = useMemo(() => (picked ? groupPlan(state, picked.people, cadence) : null), [state, picked, cadence]);
  const { months } = usePeriods(cadence);

  if (!picked || !plan) return <EmptyState icon={<Users className="h-8 w-8" />} message={t("sc.group.empty")} />;

  const totals = months.map((_, i) => plan.rows.reduce((n, r) => n + r.byMonth[i], 0));
  const peak = Math.max(0, ...totals);

  return (
    <div data-testid="sc-group-plan" data-people={plan.people} data-crowded={plan.crowdedPeople}>
      <Card className="mb-3 p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <p className="font-heading text-lg text-foreground">{groupValueLabel(state, field, picked.value, lang)}</p>
          <p className="text-sm text-muted-foreground">
            {t("sc.group.line", { people: plan.people, onboarding: plan.onboarding, pastDue: plan.pastDue })}
          </p>
        </div>
        <p className={cn("mt-2 flex items-start gap-2 text-sm", plan.crowdedPeople === 0 ? "text-foreground" : "text-destructive")} data-testid="sc-group-check">
          {plan.crowdedPeople === 0 ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
          <span>
            {plan.crowdedPeople === 0
              ? t(cadence === "month" ? "sc.group.check.ok.month" : "sc.group.check.ok.quarter")
              : t("sc.group.check.crowded", { n: plan.crowdedPeople })}
          </span>
        </p>
      </Card>

      {plan.rows.length === 0 ? (
        <EmptyState icon={<CalendarDays className="h-8 w-8" />} title={t("sc.empty.title")} message={t("sc.empty.body", { n: HORIZON_MONTHS })} />
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-sm" data-testid="sc-group-table">
            <caption className="sr-only">{t("sc.group.caption")}</caption>
            <thead>
              <tr className="border-b border-border text-xs text-muted-foreground">
                <th scope="col" className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium">{t("sc.group.training")}</th>
                {months.map((m) => (
                  <th key={m} scope="col" className="px-1.5 py-2 text-center font-medium capitalize">
                    {new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { month: "short" }).format(monthStart(m))}
                    <span className="block text-[10px] font-normal tabular-nums">{Math.floor(m / 12)}</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plan.rows.map((row) => (
                <tr key={row.training.id} className="border-b border-border" data-testid="sc-group-row" data-training={row.training.id}>
                  <th scope="row" className="sticky left-0 z-10 max-w-[14rem] bg-card px-3 py-2 text-left font-normal">
                    <span className="block text-foreground">{row.training.title[lang]}</span>
                    <span className="block text-xs text-muted-foreground">{categoryLabel(row.training.category, lang)}</span>
                  </th>
                  {row.byMonth.map((n, i) => (
                    <td key={months[i]} className="p-1 text-center">
                      <span className={cn("block rounded px-1 py-1.5 text-xs tabular-nums", n === 0 ? "text-muted-foreground/60" : "font-medium text-foreground", shade(n, plan.max))}>
                        {n === 0 ? "·" : n}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="text-xs">
                <th scope="row" className="sticky left-0 z-10 bg-card px-3 py-2 text-left font-medium text-foreground">{t("sc.group.total")}</th>
                {totals.map((n, i) => (
                  <td key={months[i]} className={cn("px-1.5 py-2 text-center tabular-nums", n === peak && peak > 0 ? "font-semibold text-foreground" : "text-muted-foreground")}>{n}</td>
                ))}
              </tr>
            </tfoot>
          </table>
        </Card>
      )}
      <p className="mt-2 text-xs text-muted-foreground">{t("sc.group.legend")}</p>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Rules
// ---------------------------------------------------------------------------

const ruleText = (state: DemoState, rules: GroupRule[], lang: Lang, t: (key: StringKey) => string): string =>
  rules
    .filter((r) => r.values.length)
    .map((r) => `${t(`db.filter.${r.field}` as StringKey)}: ${r.values.map((v) => groupValueLabel(state, r.field, v, lang)).join(", ")}`)
    .join(" · ");

const RulesTab = () => {
  const state = useDomain();
  const { t, lang } = useT();
  const to = useScreenTo();
  const rules = useMemo(() => scheduleRules(state).sort((a, b) => a.training.category.localeCompare(b.training.category) || a.training.title[lang].localeCompare(b.training.title[lang])), [state, lang]);
  const days = state.settings.onboardingDays;
  const inWindow = useMemo(() => onboardingPeople(state).length, [state]);

  const expirationSelect = (rule: ScheduleRule) => (
    <Select value={String(rule.training.expirationDays)} onValueChange={(v) => updateDomain((s) => setExpirationDays(s, rule.training.id, Number(v)))}>
      <SelectTrigger className="h-9 w-32" aria-label={t("sc.rules.col.expires")} data-testid="sc-expiration" data-training={rule.training.id}><SelectValue /></SelectTrigger>
      <SelectContent>
        {EXPIRATION_OPTIONS.map((d) => (
          <SelectItem key={d} value={String(d)}>{t(`ct.expiration.${d}` as StringKey)}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  const columns: DataColumn<ScheduleRule>[] = [
    {
      key: "training", header: t("sc.rules.col.training"),
      cell: (r) => (
        <span className="block min-w-0">
          <span className="block font-medium text-foreground">{r.training.title[lang]}</span>
          <span className="block text-xs text-muted-foreground">{categoryLabel(r.training.category, lang)}</span>
        </span>
      ),
    },
    { key: "who", header: t("sc.rules.col.who"), cell: (r) => <span className="text-sm text-foreground">{ruleText(state, r.training.assignTo, lang, t)}</span> },
    { key: "people", header: t("sc.rules.col.people"), align: "right", cellClassName: "tabular-nums", cell: (r) => r.people },
    { key: "expires", header: t("sc.rules.col.expires"), cell: expirationSelect },
    { key: "open", header: t("sc.rules.col.open"), align: "right", cellClassName: "tabular-nums", hideBelow: "lg", cell: (r) => r.open },
    { key: "done", header: t("sc.rules.col.completed"), align: "right", cellClassName: "tabular-nums", hideBelow: "lg", cell: (r) => r.completed },
    {
      key: "edit", header: <span className="sr-only">{t("sc.rules.edit")}</span>,
      cell: (r) => (
        <Link to={to(`/training/${r.training.id}/edit`)} className="inline-flex items-center gap-1 text-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
          <Pencil className="h-3.5 w-3.5" aria-hidden />
          {t("sc.rules.edit")}
        </Link>
      ),
    },
  ];

  return (
    <div data-testid="sc-rules">
      <div className="mb-4 grid gap-3 md:grid-cols-2">
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("sc.rules.onboarding.title")}</p>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span>{t("sc.rules.onboarding.before")}</span>
            <Select value={String(days)} onValueChange={(v) => updateDomain((s) => setOnboardingDays(s, Number(v)))}>
              <SelectTrigger className="h-9 w-28" aria-label={t("sc.rules.onboarding.title")} data-testid="sc-onboarding-days"><SelectValue /></SelectTrigger>
              <SelectContent>
                {ONBOARDING_OPTIONS.map((d) => (
                  <SelectItem key={d} value={String(d)}>{t("common.days.many", { n: d })}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span>{t("sc.rules.onboarding.after")}</span>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">{inWindow === 1 ? t("sc.rules.onboarding.help.one") : t("sc.rules.onboarding.help", { n: inWindow })}</p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("sc.rules.spread.title")}</p>
          <p className="mt-2 text-sm text-foreground" data-testid="sc-rules-cadence">{t(state.settings.spreadCadence === "month" ? "sc.rules.spread.month" : "sc.rules.spread.quarter")}</p>
        </Card>
      </div>

      <DataTable ariaLabel={t("sc.tab.rules")} columns={columns} rows={rules} getRowKey={(r) => r.training.id} className="hidden md:block" minWidth="min-w-[860px]" empty={t("sc.rules.empty")} />
      <ul className="space-y-2 md:hidden" data-testid="sc-rule-cards">
        {rules.map((r) => (
          <li key={r.training.id} className="rounded-lg border border-border bg-card p-3 shadow-sm">
            <p className="text-sm font-medium text-foreground">{r.training.title[lang]}</p>
            <p className="text-xs text-muted-foreground">{categoryLabel(r.training.category, lang)} · {t("team.peopleCount", { n: r.people })}</p>
            <p className="mt-1.5 text-sm text-foreground">{ruleText(state, r.training.assignTo, lang, t)}</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{t("sc.rules.col.expires")}</span>
              {expirationSelect(r)}
              <Link to={to(`/training/${r.training.id}/edit`)} className="ml-auto inline-flex items-center gap-1 text-sm text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                <Pencil className="h-3.5 w-3.5" aria-hidden />
                {t("sc.rules.edit")}
              </Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Onboarding
// ---------------------------------------------------------------------------

const OnboardingTab = () => {
  const state = useDomain();
  const { t, lang } = useT();
  const to = useScreenTo();
  const rows = useMemo(() => onboardingPeople(state), [state]);
  const days = state.settings.onboardingDays;

  if (rows.length === 0) return <EmptyState icon={<UserPlus className="h-8 w-8" />} title={t("sc.onb.empty.title")} message={t("sc.onb.empty.body", { n: days })} />;

  return (
    <div data-testid="sc-onboarding">
      <ul className="grid gap-2 md:grid-cols-2">
        {rows.map((row) => {
          const percent = row.assigned ? Math.round((row.completed / row.assigned) * 100) : 0;
          return (
            <li key={row.person.id} className="rounded-lg border border-border bg-card p-3 shadow-sm" data-testid="sc-onb-row" data-person={row.person.id}>
              <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
                <Link to={to(`/schedule?person=${row.person.id}`)} className="font-medium text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                  {fullName(row.person)}
                </Link>
                {row.person.rehiredDate && <StatusBadge tone="info" label={t("sc.onb.rehired")} />}
                <span className="ml-auto text-xs tabular-nums text-muted-foreground">{t("sc.onb.day", { day: Math.min(row.day, days), n: days })}</span>
              </div>
              <p className="text-xs text-muted-foreground">{jobTitleLabel(row.person.jobTitle, lang)} · {siteById(state, row.person.siteId)?.name}</p>
              <MeterBar value={percent} tone="brand" label={t("sc.onb.meter", { name: fullName(row.person) })} className="mt-2" />
              <p className="mt-1 flex flex-wrap justify-between gap-x-3 text-xs tabular-nums text-muted-foreground">
                <span>{t("home.progress.count", { done: row.completed, total: row.assigned })}</span>
                <span>{t("sc.onb.dueBy", { date: formatDate(row.dueBy, lang, true) })}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
};
