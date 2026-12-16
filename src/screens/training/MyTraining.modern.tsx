import { useNavigate } from "react-router-dom";
import { AlertTriangle, ArrowRight, Award, CalendarClock, CheckCircle2, Clock, GraduationCap, ListChecks, ShieldCheck, Trophy } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { MeterBar } from "@/components/MeterBar";
import { PageHeader } from "@/components/PageHeader";
import { RowLink } from "@/components/RowLink";
import { SectionHeader } from "@/components/SectionHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { StatusTone } from "@/lib/status";
import {
  assignmentStatus,
  assignmentsFor,
  lastAttempt,
  rewardLevels,
  rewardStanding,
  trainingById,
  useCurrentPerson,
  useDomain,
  videoWatched,
  type Assignment,
  type AssignmentStatus,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, formatDate, useDueLabel, useLength, useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<AssignmentStatus, StatusTone> = {
  notStarted: "muted",
  inProgress: "info",
  completed: "success",
  pastDue: "destructive",
};

/** What the next tap on an open training does. */
const actionKey = (a: Assignment, training: Training): StringKey => {
  const attempt = lastAttempt(a);
  if (attempt && !attempt.passed) return "mt.action.retake";
  if (videoWatched(a, training) && training.endTest) return "mt.action.takeTest";
  return a.furthestSecond > 0 ? "mt.action.resume" : "mt.action.start";
};

type Item = { assignment: Assignment; training: Training; status: AssignmentStatus };

/**
 * Rewards on My training (Chat J): the person's points for the calendar year,
 * how far they are from the next reward, and the rewards already earned. The
 * points come from the completion records (`rewardStanding`), so finishing a
 * training moves the bar at once. The setup is the admin's Rewards screen.
 */
const RewardsCard = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const { t, lang } = useT();
  const standing = rewardStanding(state, person.id);
  const hasLevels = rewardLevels(state.settings.rewards).length > 0;
  const number = (n: number) => n.toLocaleString(lang === "es" ? "es-US" : "en-US");
  return (
    <Card className="mb-4 border-gold/40 p-5 animate-fade-in motion-reduce:animate-none" data-testid="rewards-card">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3 sm:w-56 sm:shrink-0">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gold/15 text-gold">
            <Trophy className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0">
            <SectionHeader className="mb-0">{t("rw.card.title")}</SectionHeader>
            <p className="flex items-baseline gap-1.5">
              <span className="text-3xl font-medium tracking-tight tabular-nums text-foreground" data-testid="rewards-points">{number(standing.points)}</span>
              <span className="text-xs text-muted-foreground">{t("rw.card.points", { year: new Date().getFullYear() })}</span>
            </p>
          </div>
        </div>
        <div className="min-w-0 flex-1">
          {standing.next ? (
            <>
              <p className="text-sm font-medium text-foreground" data-testid="rewards-next">{t("rw.card.toNext", { n: number(standing.toNext), reward: standing.next.name[lang] })}</p>
              <MeterBar value={standing.progress} tone="gold" label={t("rw.card.progress", { reward: standing.next.name[lang], percent: standing.progress })} className="mt-2" />
            </>
          ) : (
            <p className="text-sm font-medium text-foreground" data-testid="rewards-next">{t(hasLevels ? "rw.card.top" : "rw.card.noLevels")}</p>
          )}
          {standing.earned.length > 0 && (
            <ul className="mt-3 flex flex-wrap items-center gap-1.5" aria-label={t("rw.card.earned")} data-testid="rewards-earned">
              {standing.earned.map((level) => (
                <li key={level.id} className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-1 text-xs font-medium text-foreground">
                  <Award className="h-3.5 w-3.5 text-gold" aria-hidden />
                  {level.name[lang]}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Card>
  );
};

/**
 * My training, Modernized (spec 4.1): one list of everything assigned to the
 * signed-in person, grouped Past due / Due soon / Completed, each with its
 * category, length, due date, status and certified-until date, and a way to
 * resume where they left off. Replaces today's Activity Alerts grid, the
 * Protocol / Training list and the Training / Testing list. Phone-first.
 */
export const MyTrainingModern = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { t, lang } = useT();
  const dueLabel = useDueLabel();
  const length = useLength();

  const items: Item[] = assignmentsFor(state, person.id).flatMap((assignment) => {
    const training = trainingById(state, assignment.trainingId);
    return training ? [{ assignment, training, status: assignmentStatus(assignment) }] : [];
  });
  const open = items.filter((i) => i.status !== "completed").sort((a, b) => a.assignment.dueDate.localeCompare(b.assignment.dueDate));
  const pastDue = open.filter((i) => i.status === "pastDue");
  const dueSoon = open.filter((i) => i.status !== "pastDue");
  const completed = items
    .filter((i) => i.status === "completed")
    .sort((a, b) => (b.assignment.completedAt ?? "").localeCompare(a.assignment.completedAt ?? ""));
  // "Resume where you left off": the started training that is due first.
  const resume = open.find((i) => i.assignment.furthestSecond > 0 || i.assignment.attempts.length > 0);
  const resumePercent = resume
    ? Math.round((Math.min(resume.assignment.furthestSecond, resume.training.video.durationSeconds) / resume.training.video.durationSeconds) * 100)
    : 0;
  const resumeAttempt = resume ? lastAttempt(resume.assignment) : undefined;

  if (!items.length) {
    return (
      <>
        <PageHeader title={t("nav.myTraining")} />
        <EmptyState icon={<GraduationCap className="h-8 w-8" />} title={t("mt.empty.title")} message={t("mt.empty")} />
      </>
    );
  }

  const row = ({ assignment, training, status }: Item) => {
    const attempt = lastAttempt(assignment);
    const failed = attempt && !attempt.passed && status !== "completed";
    return (
      <li key={assignment.id}>
        <RowLink
          to={to(`/training/${training.id}`)}
          trailing={<StatusBadge tone={STATUS_TONE[status]} label={t(`status.${status}` as StringKey)} className="hidden sm:inline-flex" />}
        >
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-medium text-foreground">{training.title[lang]}</span>
            <StatusBadge tone={STATUS_TONE[status]} label={t(`status.${status}` as StringKey)} className="sm:hidden" />
          </span>
          <span className="mt-0.5 block text-xs text-muted-foreground">
            {categoryLabel(training.category, lang)} · {length(training.video.durationSeconds)} · {t(training.endTest ? "mt.videoAndTest" : "mt.videoOnly")}
          </span>
          {status === "completed" ? (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              {assignment.completedAt && <span className="text-muted-foreground">{t("mt.completedOn", { date: formatDate(assignment.completedAt, lang, true) })}</span>}
              {attempt?.passed && <span className="tabular-nums text-muted-foreground">{t("mt.score", { score: attempt.score })}</span>}
              {assignment.certifiedUntil && (
                <span className="inline-flex items-center gap-1 font-medium text-success">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  {t("mt.certifiedUntil", { date: formatDate(assignment.certifiedUntil, lang, true) })}
                </span>
              )}
            </span>
          ) : (
            <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
              <span className={cn("inline-flex items-center gap-1 font-medium", status === "pastDue" ? "text-destructive" : "text-foreground")}>
                <CalendarClock className="h-3.5 w-3.5" aria-hidden />
                {dueLabel(assignment.dueDate)}
              </span>
              <span className="font-medium text-link">{t(actionKey(assignment, training))}</span>
            </span>
          )}
          {failed && training.endTest && (
            <span className="mt-1 block text-xs text-warning">
              {t("mt.failedNote", { score: attempt.score, passing: training.endTest.passingPercent })}
            </span>
          )}
        </RowLink>
      </li>
    );
  };

  return (
    <>
      <PageHeader title={t("nav.myTraining")} />

      {/* One strip rather than three tiles: it has to fit a phone in Spanish. */}
      <Card className="mb-4 grid grid-cols-3 divide-x divide-border p-0 animate-fade-in motion-reduce:animate-none">
        {[
          { label: t("mt.stat.assigned"), value: items.length, icon: <ListChecks className="h-4 w-4" aria-hidden />, tone: "text-foreground" },
          { label: t("mt.stat.completed"), value: completed.length, icon: <CheckCircle2 className="h-4 w-4" aria-hidden />, tone: "text-success" },
          { label: t("mt.stat.pastDue"), value: pastDue.length, icon: <AlertTriangle className="h-4 w-4" aria-hidden />, tone: pastDue.length ? "text-destructive" : "text-foreground" },
        ].map((stat) => (
          <div key={stat.label} className="min-w-0 px-3 py-3 text-center sm:px-5 sm:py-4 sm:text-left">
            <p className={cn("text-2xl font-medium tracking-tight tabular-nums", stat.tone)}>{stat.value}</p>
            <p className="mt-0.5 flex items-center justify-center gap-1.5 text-xs text-muted-foreground sm:justify-start">
              <span className="hidden sm:inline">{stat.icon}</span>
              <span className="truncate">{stat.label}</span>
            </p>
          </div>
        ))}
      </Card>

      <RewardsCard />

      {resume && (
        <Card className="mb-4 flex flex-col gap-4 border-brand/30 p-5 animate-fade-in motion-reduce:animate-none sm:flex-row sm:items-center">
          <span className="hidden h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand sm:flex">
            <GraduationCap className="h-6 w-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <SectionHeader className="mb-1">{t("mt.resume.title")}</SectionHeader>
            <h2 className="text-lg font-medium tracking-tight text-foreground text-balance">{resume.training.title[lang]}</h2>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-sm">
              <span className={cn("inline-flex items-center gap-1.5 font-medium", resume.status === "pastDue" && "text-destructive")}>
                <CalendarClock className="h-4 w-4" aria-hidden />
                {dueLabel(resume.assignment.dueDate)}
              </span>
              <span className="inline-flex items-center gap-1.5 text-muted-foreground">
                <Clock className="h-4 w-4" aria-hidden />
                {length(resume.training.video.durationSeconds)}
              </span>
            </p>
            <MeterBar value={resumePercent} tone="gold" label={t("mt.resume.watched", { percent: resumePercent })} className="mt-3 max-w-md" />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {t("mt.resume.watched", { percent: resumePercent })}
              {resumeAttempt && !resumeAttempt.passed && resume.training.endTest && (
                <span className="text-warning"> · {t("mt.failedNote", { score: resumeAttempt.score, passing: resume.training.endTest.passingPercent })}</span>
              )}
            </p>
          </div>
          <Button className="group shrink-0 self-start sm:self-center" onClick={() => navigate(to(`/training/${resume.training.id}`))}>
            {t(actionKey(resume.assignment, resume.training))}
            <ArrowRight className="transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
          </Button>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          {pastDue.length > 0 && (
            <Card className="border-destructive/30 p-5">
              <div className="flex items-center justify-between gap-2">
                <SectionHeader className="mb-0">{t("mt.group.pastDue")}</SectionHeader>
                <StatusBadge tone="destructive" label={pastDue.length} />
              </div>
              <ul className="mt-1 divide-y divide-border">{pastDue.map(row)}</ul>
            </Card>
          )}
          <Card className="p-5">
            <div className="flex items-center justify-between gap-2">
              <SectionHeader className="mb-0">{t("mt.group.dueSoon")}</SectionHeader>
              {dueSoon.length > 0 && <StatusBadge tone="muted" label={dueSoon.length} />}
            </div>
            {dueSoon.length ? (
              <ul className="mt-1 divide-y divide-border">{dueSoon.map(row)}</ul>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">{t("mt.group.dueSoon.none")}</p>
            )}
          </Card>
        </div>

        <Card className="self-start p-5">
          <div className="flex items-center justify-between gap-2">
            <SectionHeader className="mb-0">{t("mt.group.completed")}</SectionHeader>
            {completed.length > 0 && <StatusBadge tone="success" label={completed.length} />}
          </div>
          {completed.length ? (
            <ul className="mt-1 divide-y divide-border">{completed.map(row)}</ul>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">{t("mt.group.completed.none")}</p>
          )}
        </Card>
      </div>
    </>
  );
};
