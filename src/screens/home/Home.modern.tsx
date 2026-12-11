import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileCheck2,
  FileUp,
  GraduationCap,
  RefreshCw,
  ShieldCheck,
  UsersRound,
  Wrench,
} from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { MeterBar, complianceTone } from "@/components/MeterBar";
import { PageHeader } from "@/components/PageHeader";
import { RowLink } from "@/components/RowLink";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { StatusTone } from "@/lib/status";
import {
  allReports,
  assignmentStatus,
  assignmentsFor,
  complianceFor,
  countWorkOrders,
  currentVersion,
  daysUntil,
  directReports,
  fullName,
  latestAuditAverage,
  pastDueFor,
  personById,
  siteById,
  sopsToSign,
  trainingById,
  useCurrentPerson,
  useDomain,
  type Assignment,
  type AssignmentStatus,
  type DemoState,
  type Person,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, formatDate, jobTitleLabel, useT, type StringKey } from "@/i18n";

type HomeTab = "mine" | "team" | "company";

const STATUS_TONE: Record<AssignmentStatus, StatusTone> = {
  notStarted: "muted",
  inProgress: "info",
  completed: "success",
  pastDue: "destructive",
};

/** "Due in 6 days" / "4 days past due", in the current language. */
const useDueLabel = () => {
  const { t, lang } = useT();
  return (dueDate: string) => {
    const days = daysUntil(dueDate);
    if (days < -1) return t("due.pastDays", { n: -days });
    if (days === -1) return t("due.pastOne");
    if (days === 0) return t("due.today");
    if (days === 1) return t("due.tomorrow");
    if (days <= 14) return t("due.inDays", { n: days });
    return t("due.on", { date: formatDate(dueDate, lang) });
  };
};

const useLength = () => {
  const { t } = useT();
  return (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return s ? t("length.minSec", { m, s }) : t("length.min", { m });
  };
};

// ---------------------------------------------------------------------------
// My training (every role)
// ---------------------------------------------------------------------------

const MyTraining = ({ state, person }: { state: DemoState; person: Person }) => {
  const { t, lang } = useT();
  const navigate = useNavigate();
  const to = useScreenTo();
  const dueLabel = useDueLabel();
  const length = useLength();

  const mine = assignmentsFor(state, person.id);
  const open = mine
    .filter((a) => a.progress !== "completed")
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const pastDue = open.filter((a) => assignmentStatus(a) === "pastDue");
  const upcoming = open.filter((a) => assignmentStatus(a) !== "pastDue");
  const next: Assignment | undefined = upcoming[0] ?? pastDue[0];
  const rest = upcoming.filter((a) => a !== next).slice(0, 3);
  const completed = mine.filter((a) => a.progress === "completed").length;
  const percent = mine.length ? Math.round((completed / mine.length) * 100) : 0;
  const toSign = sopsToSign(state, person);

  const nextTraining = next ? trainingById(state, next.trainingId) : undefined;
  const lastAttempt = next?.attempts[next.attempts.length - 1];
  const failedLast = lastAttempt && !lastAttempt.passed;
  const nextStatus = next ? assignmentStatus(next) : null;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Due next */}
      <div className="lg:col-span-2">
        {next && nextTraining && nextStatus ? (
          <Card className="flex h-full flex-col gap-4 border-brand/30 p-5 animate-fade-in motion-reduce:animate-none">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <SectionHeader className="mb-0">{t("home.dueNext")}</SectionHeader>
              <StatusBadge tone={STATUS_TONE[nextStatus]} label={t(`status.${nextStatus}` as StringKey)} />
            </div>
            <div className="flex items-start gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <GraduationCap className="h-6 w-6" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="text-xl font-medium tracking-tight text-foreground text-balance">
                  {nextTraining.title[lang]}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">{nextTraining.description[lang]}</p>
                <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-foreground">
                  <span className={nextStatus === "pastDue" ? "inline-flex items-center gap-1.5 font-medium text-destructive" : "inline-flex items-center gap-1.5 font-medium"}>
                    <CalendarClock className="h-4 w-4" aria-hidden />
                    {dueLabel(next.dueDate)}
                  </span>
                  <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                    <Clock className="h-4 w-4" aria-hidden />
                    {length(nextTraining.video.durationSeconds)}
                  </span>
                  <span className="text-muted-foreground">{categoryLabel(nextTraining.category, lang)}</span>
                </p>
                {failedLast && nextTraining.endTest && (
                  <p className="mt-2 text-sm text-warning">
                    {t("home.lastAttempt", { score: lastAttempt.score, passing: nextTraining.endTest.passingPercent })}
                  </p>
                )}
              </div>
            </div>
            <div className="mt-auto flex flex-wrap items-center gap-3">
              <Button onClick={() => navigate(to(`/training/${nextTraining.id}`))} className="group">
                {failedLast ? t("home.retake") : next.progress === "inProgress" ? t("home.resume") : t("home.start")}
                <ArrowRight className="ml-1 h-4 w-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
              </Button>
              <Link
                to={to("/training")}
                className="rounded text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
              >
                {t("home.seeAll")}
              </Link>
            </div>
          </Card>
        ) : (
          <EmptyState
            className="h-full justify-center"
            icon={<CheckCircle2 className="h-8 w-8" />}
            title={t("home.nothingDue.title")}
            message={t("home.nothingDue")}
          />
        )}
      </div>

      {/* Progress */}
      <Card className="p-5 animate-fade-in motion-reduce:animate-none">
        <SectionHeader>{t("home.progress")}</SectionHeader>
        {mine.length ? (
          <>
            <p className="text-3xl font-medium tracking-tight tabular-nums text-foreground">{percent}%</p>
            <MeterBar value={percent} tone="gold" label={t("home.progress")} className="mt-3" />
            <p className="mt-3 text-sm text-muted-foreground">
              {t("home.progress.count", { done: completed, total: mine.length })}
            </p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{t("home.progress.none")}</p>
        )}
      </Card>

      {/* Past due */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <SectionHeader className="mb-0">{t("home.pastDue")}</SectionHeader>
          {pastDue.length > 0 && <StatusBadge tone="destructive" label={pastDue.length} />}
        </div>
        {pastDue.length ? (
          <ul className="mt-2">
            {pastDue.map((a) => {
              const training = trainingById(state, a.trainingId);
              if (!training) return null;
              return (
                <li key={a.id}>
                  <RowLink to={to(`/training/${training.id}`)}>
                    <span className="block truncate text-sm font-medium text-foreground">{training.title[lang]}</span>
                    <span className="block text-xs font-medium text-destructive">{dueLabel(a.dueDate)}</span>
                  </RowLink>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{t("home.pastDue.none")}</p>
        )}
      </Card>

      {/* Coming up */}
      <Card className="p-5">
        <SectionHeader className="mb-0">{t("home.upNext")}</SectionHeader>
        {rest.length ? (
          <ul className="mt-2">
            {rest.map((a) => {
              const training = trainingById(state, a.trainingId);
              if (!training) return null;
              return (
                <li key={a.id}>
                  <RowLink to={to(`/training/${training.id}`)}>
                    <span className="block truncate text-sm font-medium text-foreground">{training.title[lang]}</span>
                    <span className="block text-xs text-muted-foreground">
                      {dueLabel(a.dueDate)} · {length(training.video.durationSeconds)}
                    </span>
                  </RowLink>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{t("home.upNext.none")}</p>
        )}
      </Card>

      {/* SOPs to sign */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <SectionHeader className="mb-0">{t("home.sops")}</SectionHeader>
          {toSign.length > 0 && <StatusBadge tone="warning" label={toSign.length} />}
        </div>
        {toSign.length ? (
          <ul className="mt-2">
            {toSign.map((sop) => {
              const version = currentVersion(sop);
              return (
                <li key={sop.id}>
                  <RowLink to={to(`/sops/${sop.id}`)}>
                    <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                      <FileCheck2 className="h-4 w-4 shrink-0 text-gold" aria-hidden />
                      <span className="truncate">{sop.title}</span>
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {t("home.sops.version", { n: version.number, date: formatDate(version.publishedAt, lang) })}
                    </span>
                  </RowLink>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">{t("home.sops.none")}</p>
        )}
      </Card>

      {/* Designated SOP publisher */}
      {person.sopPublisher && (
        <Card className="flex flex-col gap-3 border-gold/40 bg-gold-light p-5 lg:col-span-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <FileUp className="mt-0.5 h-5 w-5 shrink-0 text-gold" aria-hidden />
            <div>
              <p className="font-medium text-foreground">{t("home.publish.title")}</p>
              <p className="text-sm text-foreground/80">{t("home.publish.body")}</p>
            </div>
          </div>
          <Button variant="outline" className="shrink-0 self-start sm:self-center" onClick={() => navigate(to("/sops?action=publish"))}>
            {t("nav.publishSop")}
          </Button>
        </Card>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// My team (manager)
// ---------------------------------------------------------------------------

const MyTeam = ({ state, person }: { state: DemoState; person: Person }) => {
  const to = useScreenTo();
  const { t, lang } = useT();
  const direct = directReports(state, person.id);
  const everyone = allReports(state, person.id);
  const summary = complianceFor(state, everyone);
  const late = pastDueFor(state, everyone);
  const latePeople = new Set(late.map((a) => a.personId)).size;
  const expiring = state.assignments.filter((a) => {
    if (a.superseded || !a.certifiedUntil || !everyone.some((p) => p.id === a.personId)) return false;
    const days = daysUntil(a.certifiedUntil);
    return days >= 0 && days <= 7;
  });

  // Each direct report's own team (themself plus everyone under them).
  const teams = direct
    .map((lead) => {
      const members = [lead, ...allReports(state, lead.id)];
      return { lead, members, summary: complianceFor(state, members) };
    })
    .sort((a, b) => a.summary.percent - b.summary.percent);

  if (!everyone.length) {
    return <EmptyState icon={<UsersRound className="h-8 w-8" />} title={t("team.empty.title")} message={t("team.empty.body")} />;
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("team.compliance")} value={`${summary.percent}%`} helper={t("team.compliance.helper", { current: summary.total - summary.pastDue, total: summary.total })} icon={<ShieldCheck className="h-4 w-4" aria-hidden />} />
        <StatCard delay={60} label={t("team.people")} value={everyone.length} helper={t("team.people.helper", { direct: direct.length, indirect: everyone.length - direct.length })} icon={<UsersRound className="h-4 w-4" aria-hidden />} />
        <StatCard delay={120} label={t("team.pastDue")} value={late.length} helper={latePeople === 1 ? t("team.pastDue.helper.one") : t("team.pastDue.helper.many", { n: latePeople })} icon={<AlertTriangle className="h-4 w-4" aria-hidden />} />
        <StatCard delay={180} label={t("team.expiring")} value={expiring.length} helper={t("team.expiring.helper")} icon={<CalendarClock className="h-4 w-4" aria-hidden />} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeader>{t("team.byTeam")}</SectionHeader>
          <ul className="space-y-3">
            {teams.map(({ lead, members, summary: s }) => (
              <li key={lead.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-foreground">{fullName(lead)}</span>
                    <span className="text-muted-foreground"> · {siteById(state, lead.siteId)?.name} · {t("team.peopleCount", { n: members.length })}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-foreground">{s.percent}%</span>
                </div>
                <MeterBar value={s.percent} tone={complianceTone(s.percent)} label={t("team.meter", { name: fullName(lead) })} className="mt-1.5" />
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <SectionHeader className="mb-0">{t("team.whoLate")}</SectionHeader>
            <Link to={to("/dashboards")} className="rounded text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
              {t("common.openDashboards")}
            </Link>
          </div>
          {late.length ? (
            <ul className="mt-3 divide-y divide-border">
              {late.slice(0, 7).map((a) => {
                const who = personById(state, a.personId);
                const training = trainingById(state, a.trainingId);
                if (!who || !training) return null;
                const days = -daysUntil(a.dueDate);
                return (
                  <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium text-foreground">{fullName(who)}</span>
                      <span className="block truncate text-xs text-muted-foreground">
                        {training.title[lang]} · {siteById(state, who.siteId)?.name}
                      </span>
                    </span>
                    <StatusBadge tone="destructive" label={days === 1 ? t("common.days.one") : t("common.days.many", { n: days })} className="shrink-0 tabular-nums" />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{t("team.noneLate")}</p>
          )}
          {late.length > 7 && <p className="mt-2 text-xs text-muted-foreground">{t("team.more", { n: late.length - 7 })}</p>}
        </Card>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Company (admin)
// ---------------------------------------------------------------------------

const Company = ({ state }: { state: DemoState }) => {
  const to = useScreenTo();
  const { t, lang } = useT();
  const active = state.people.filter((p) => p.status === "active");
  const summary = complianceFor(state, active);
  const openOrders = state.workOrders.filter((w) => !w.archivedAt);
  const counts = countWorkOrders(openOrders);
  const lastImport = state.importRuns[0];
  const audit = latestAuditAverage(state);
  const number = (n: number) => n.toLocaleString(lang === "es" ? "es-US" : "en-US");

  const bySite = state.sites
    .map((site) => {
      const members = active.filter((p) => p.siteId === site.id);
      return { site, members, summary: complianceFor(state, members) };
    })
    .filter((row) => row.summary.total > 0)
    .sort((a, b) => a.summary.percent - b.summary.percent)
    .slice(0, 6);

  const warningCount = lastImport?.warnings.length ?? 0;
  const warningsLabel = warningCount === 1 ? t("company.warnings.one") : t("company.warnings.many", { n: warningCount });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={t("company.compliance")} value={`${summary.percent}%`} helper={t("company.compliance.helper", { pastDue: summary.pastDue, total: number(summary.total) })} icon={<ShieldCheck className="h-4 w-4" aria-hidden />} />
        <StatCard delay={60} label={t("company.openWo")} value={openOrders.length} helper={t("company.openWo.helper", { pastDue: counts.pastDue, emergency: counts.emergency })} icon={<Wrench className="h-4 w-4" aria-hidden />} />
        <StatCard delay={120} label={t("company.lastImport")} value={lastImport ? formatDate(lastImport.date, lang) : t("common.none")} helper={lastImport ? t("company.lastImport.helper", { added: lastImport.counts.added, transferred: lastImport.counts.transferred, warnings: warningsLabel }) : t("company.noImport")} icon={<RefreshCw className="h-4 w-4" aria-hidden />} />
        <StatCard delay={180} label={t("company.audit")} value={audit ? `${audit.score}%` : t("common.none")} helper={t("company.audit.helper")} icon={<ClipboardCheck className="h-4 w-4" aria-hidden />} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <SectionHeader className="mb-0">{t("company.attention")}</SectionHeader>
            <Link to={to("/dashboards")} className="rounded text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
              {t("common.openDashboards")}
            </Link>
          </div>
          <ul className="mt-3 space-y-3">
            {bySite.map(({ site, members, summary: s }, i) => (
              <li key={site.id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate">
                    <span className="font-medium text-foreground">{site.name}</span>
                    <span className="text-muted-foreground"> · {t("company.siteLine", { people: members.length, pastDue: s.pastDue })}</span>
                  </span>
                  <span className="shrink-0 font-medium tabular-nums text-foreground">{s.percent}%</span>
                </div>
                <MeterBar value={s.percent} tone={complianceTone(s.percent)} label={t("company.siteMeter", { site: site.name })} className="mt-1.5" />
                {i === 0 && s.percent < 75 && (
                  <p className="mt-1 text-xs text-destructive">{t("company.lowest")}</p>
                )}
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <SectionHeader className="mb-0">{t("company.importTitle")}</SectionHeader>
            <StatusBadge tone="ai" label={t("common.simulated")} />
          </div>
          {lastImport ? (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                {t("company.importLine", {
                  date: formatDate(lastImport.date, lang, true),
                  added: lastImport.counts.added,
                  changed: lastImport.counts.changed,
                  terminated: lastImport.counts.terminated,
                  rehired: lastImport.counts.rehired,
                  transferred: lastImport.counts.transferred,
                })}
              </p>
              <ul className="mt-3 divide-y divide-border">
                {lastImport.changes.map((change) => {
                  const who = personById(state, change.personId);
                  return (
                    <li key={`${change.personId}-${change.type}`} className="py-2.5">
                      <span className="flex items-center gap-2 text-sm font-medium text-foreground">
                        {who ? fullName(who) : t("company.unknownPerson")}
                        <StatusBadge tone={change.type === "terminated" ? "muted" : "brand"} label={t(`import.${change.type}` as StringKey)} />
                      </span>
                      <span className="block text-xs text-muted-foreground">{change.detail[lang]}</span>
                    </li>
                  );
                })}
              </ul>
              {lastImport.warnings.map((w) => (
                <p key={w.message.en} className="mt-3 flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm text-foreground">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
                  <span>
                    {w.personId && personById(state, w.personId) ? `${fullName(personById(state, w.personId)!)}: ` : ""}
                    {w.message[lang]}
                  </span>
                </p>
              ))}
              <Link to={to("/people")} className="mt-3 inline-block rounded text-sm font-medium text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                {t("company.openPeople")}
              </Link>
            </>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{t("company.noImport")}</p>
          )}
        </Card>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

/**
 * Home, Modernized: what each role needs first. Employees see My training;
 * managers add My team; admins see Company. Replaces today's Site Dashboard,
 * which shows work orders and asset readings to everyone and nothing about
 * training.
 */
export const HomeModern = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const { t, lang } = useT();
  const navigate = useNavigate();
  const to = useScreenTo();
  const [params] = useSearchParams();

  const tabs: HomeTab[] = person.role === "admin" ? ["company", "mine"] : person.role === "manager" ? ["mine", "team"] : ["mine"];
  const requested = params.get("tab") as HomeTab | null;
  const tab: HomeTab = requested && tabs.includes(requested) ? requested : tabs[0];

  const hour = new Date().getHours();
  const greeting = hour < 12 ? t("home.greeting.morning") : hour < 18 ? t("home.greeting.afternoon") : t("home.greeting.evening");
  const site = siteById(state, person.siteId);

  return (
    <>
      <PageHeader
        title={`${greeting}, ${person.firstName}`}
        subtitle={`${jobTitleLabel(person.jobTitle, lang)}${site ? ` · ${site.name}` : ""}`}
        actions={
          tabs.length > 1 ? (
            <SegmentedSwitch<HomeTab>
              ariaLabel={t("home.viewSwitch")}
              size="md"
              value={tab}
              onChange={(next) => navigate(to(next === tabs[0] ? "/" : `/?tab=${next}`))}
              options={tabs.map((key) => ({ value: key, label: t(`home.tab.${key}` as StringKey) }))}
            />
          ) : undefined
        }
      />
      {tab === "mine" && <MyTraining state={state} person={person} />}
      {tab === "team" && <MyTeam state={state} person={person} />}
      {tab === "company" && <Company state={state} />}
    </>
  );
};
