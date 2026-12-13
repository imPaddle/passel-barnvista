import { OptionOnly } from "@/demo/OptionOnly";
import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { CalendarClock, Check, CheckCircle2, CircleHelp, ClipboardCheck, Clock, Eye, FileQuestion, RotateCcw, ShieldCheck, XCircle } from "lucide-react";
import { BackLink } from "@/components/BackLink";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { QuestionCard } from "@/components/training/QuestionCard";
import { TrainingPlayer } from "@/components/training/TrainingPlayer";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { StatusTone } from "@/lib/status";
import {
  addAttempt,
  answerInVideo,
  assignmentStatus,
  currentAssignment,
  lastAttempt,
  scoreTest,
  setLanguage,
  trainingById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  videoWatched,
  watchTo,
  withAssignment,
  type Assignment,
  type AssignmentStatus,
  type Attempt,
  type Lang,
  type TestResult,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { categoryLabel, formatDate, formatDateTime, useDueLabel, useLength, useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

const STATUS_TONE: Record<AssignmentStatus, StatusTone> = {
  notStarted: "muted",
  inProgress: "info",
  completed: "success",
  pastDue: "destructive",
};

type Mode = "watch" | "test" | "result";
type Stage = Mode | "ready" | "done";

/** A stand-in record for someone previewing a training that is not assigned to them. Never saved. */
const previewRecord = (trainingId: string): Assignment => ({
  id: "preview",
  personId: "preview",
  trainingId,
  assignedAt: new Date().toISOString(),
  dueDate: new Date(Date.now() + 30 * 86_400_000).toISOString(),
  reason: "manual",
  progress: "notStarted",
  superseded: false,
  furthestSecond: 0,
  readAt: null,
  inVideoAnswers: {},
  attempts: [],
  completedAt: null,
  certifiedUntil: null,
});

/**
 * Take a training, Modernized (spec 4.1). One page for what today is a video
 * link on another site, a "Mark As Read" click and a separate test:
 * watch the video (no skipping ahead), answer the in-video questions, then
 * take the end test if the training has one. A fail is recorded and the
 * training stays due; a pass certifies.
 */
export const TakeTrainingModern = () => {
  const { id = "" } = useParams();
  // A fresh screen per training: the player and the test keep local state.
  return <TakeTraining key={id} trainingId={id} />;
};

const TakeTraining = ({ trainingId }: { trainingId: string }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { t, lang } = useT();
  const dueLabel = useDueLabel();
  const length = useLength();

  const training = trainingById(state, trainingId);
  const assigned = currentAssignment(state, person.id, trainingId);
  const [preview, setPreview] = useState<Assignment>(() => previewRecord(trainingId));
  const [mode, setMode] = useState<Mode | null>(null);
  const [result, setResult] = useState<{ result: TestResult; answers: Record<string, string[]>; certifiedUntil: string | null } | null>(null);

  const record = assigned ?? preview;
  const published = training?.status === "published" ? training : undefined;
  const done = record.progress === "completed";
  const stage: Stage = mode ?? (done ? "done" : published && videoWatched(record, published) && published.endTest ? "ready" : "watch");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [stage]);

  if (!published) {
    return (
      <>
        <BackLink to={to("/training")}>{t("tt.back")}</BackLink>
        <EmptyState icon={<FileQuestion className="h-8 w-8" />} title={t("tt.notFound.title")} message={t("tt.notFound")} />
      </>
    );
  }

  /** Change the record: the saved assignment, or the local stand-in when previewing. */
  const apply = (fn: (a: Assignment) => Assignment) => {
    if (assigned) updateDomain((s) => withAssignment(s, assigned.id, fn));
    else setPreview(fn);
  };

  const test = published.endTest;
  const status = assignmentStatus(record);
  const attempt = lastAttempt(record);
  const failedLast = Boolean(attempt && !attempt.passed);

  const submit = (answers: Record<string, string[]>) => {
    const scored = scoreTest(published, answers);
    const next = addAttempt(record, published, answers);
    apply(() => next);
    setResult({ result: scored, answers, certifiedUntil: next.certifiedUntil });
    setMode("result");
  };

  // ---- Steps strip: video, then the end test when there is one, then certified ----
  const steps: { key: string; label: string }[] = [
    { key: "video", label: t("tt.step.video") },
    ...(test ? [{ key: "test", label: t("tt.step.test") }] : []),
    { key: "certified", label: t("tt.step.certified") },
  ];
  const passedNow = stage === "result" && result?.result.passed;
  const currentStep = stage === "done" || passedNow ? steps.length : stage === "watch" ? 0 : 1;

  return (
    <>
      <BackLink to={to("/training")}>{t("tt.back")}</BackLink>
      <PageHeader
        eyebrow={categoryLabel(published.category, lang)}
        title={published.title[lang]}
        subtitle={published.description[lang]}
        actions={
          <SegmentedSwitch<Lang>
            ariaLabel={t("tt.language")}
            value={lang}
            onChange={setLanguage}
            size="md"
            options={[
              { value: "en", label: "English" },
              { value: "es", label: "Español" },
            ]}
          />
        }
        className="mb-4"
      />

      <p className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
        {assigned && <StatusBadge tone={STATUS_TONE[status]} label={t(`status.${status}` as StringKey)} />}
        {assigned && !done && (
          <span className={cn("inline-flex items-center gap-1.5 font-medium", status === "pastDue" ? "text-destructive" : "text-foreground")}>
            <CalendarClock className="h-4 w-4" aria-hidden />
            {dueLabel(record.dueDate)}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <Clock className="h-4 w-4" aria-hidden />
          {length(published.video.durationSeconds)}
        </span>
        {published.breakpoints.length > 0 && (
          <span className="inline-flex items-center gap-1.5">
            <CircleHelp className="h-4 w-4" aria-hidden />
            {published.breakpoints.length === 1 ? t("tt.meta.questions.one") : t("tt.meta.questions.many", { n: published.breakpoints.length })}
          </span>
        )}
        <span className="inline-flex items-center gap-1.5">
          <ClipboardCheck className="h-4 w-4" aria-hidden />
          {test ? t("tt.meta.test", { n: test.questions.length, passing: test.passingPercent }) : t("tt.meta.noTest")}
        </span>
      </p>

      <ol aria-label={t("tt.steps")} className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm sm:gap-x-2">
        {steps.map((step, i) => {
          const complete = i < currentStep;
          const current = i === currentStep;
          return (
            <li key={step.key} aria-current={current ? "step" : undefined} className="flex items-center gap-2">
              {i > 0 && <span aria-hidden className={cn("hidden h-px w-8 sm:block", complete || current ? "bg-brand" : "bg-border")} />}
              <span
                className={cn(
                  "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                  complete ? "border-success bg-success text-success-foreground"
                  : current ? "border-brand bg-brand text-brand-foreground"
                  : "border-border text-muted-foreground",
                )}
              >
                {complete ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn(current ? "font-medium text-foreground" : "text-muted-foreground")}>{step.label}</span>
            </li>
          );
        })}
      </ol>

      {!assigned && (
        <p className="mb-4 flex items-start gap-2 rounded-lg border border-info/40 bg-info/10 px-3 py-2 text-sm text-foreground">
          <Eye className="mt-0.5 h-4 w-4 shrink-0 text-info" aria-hidden />
          {t("tt.preview")}
        </p>
      )}

      <div className="mx-auto max-w-3xl">
        {stage === "watch" && (
          <TrainingPlayer
            training={published}
            lang={lang}
            initialFurthest={record.furthestSecond}
            answeredIds={Object.keys(record.inVideoAnswers)}
            onProgress={(second) => apply((a) => watchTo(a, published, second))}
            onAnswer={(bpId, ids, correct) => apply((a) => answerInVideo(a, bpId, ids, correct))}
            onEnded={() => setMode(null)}
          />
        )}

        {stage === "ready" && test && (
          <Card className="p-5 animate-fade-in motion-reduce:animate-none sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <ClipboardCheck className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-medium tracking-tight text-foreground text-balance">{t("test.ready.title")}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{t("test.ready.body", { n: test.questions.length, passing: test.passingPercent })}</p>
                {failedLast && attempt && <p className="mt-2 text-sm font-medium text-warning">{t("test.ready.failed", { score: attempt.score })}</p>}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button onClick={() => setMode("test")}>{failedLast ? t("test.retake") : t("test.start")}</Button>
              <Button variant="outline" onClick={() => setMode("watch")}>
                <RotateCcw aria-hidden />
                {t("test.watchAgain")}
              </Button>
            </div>
            {record.attempts.length > 0 && <OptionOnly block className="mt-5"><AttemptList attempts={record.attempts} /></OptionOnly>}
          </Card>
        )}

        {stage === "test" && test && (
          <TestForm key={record.attempts.length} training={published} lang={lang} onSubmit={submit} onCancel={() => setMode(null)} />
        )}

        {stage === "result" && result && test && (
          <div className="space-y-4">
            <Card className={cn("p-5 animate-fade-in motion-reduce:animate-none sm:p-6", result.result.passed ? "border-success/50" : "border-warning/50")}>
              <div className="flex items-start gap-4">
                <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-xl", result.result.passed ? "bg-success/10 text-success" : "bg-warning/10 text-warning")}>
                  {result.result.passed ? <ShieldCheck className="h-5 w-5" aria-hidden /> : <XCircle className="h-5 w-5" aria-hidden />}
                </span>
                <div className="min-w-0" role="status">
                  <h2 className="text-lg font-medium tracking-tight text-foreground text-balance">
                    {result.result.passed ? t("test.pass.title") : t("test.fail.title")}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {result.result.passed
                      ? t("test.pass.body", {
                          score: result.result.score,
                          correct: result.result.correctCount,
                          total: result.result.total,
                          date: formatDate(result.certifiedUntil ?? record.certifiedUntil ?? Date.now(), lang, true),
                        })
                      : t("test.fail.body", { score: result.result.score, correct: result.result.correctCount, total: result.result.total, passing: test.passingPercent })}
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                {!result.result.passed && <Button onClick={() => setMode("test")}>{t("test.retake")}</Button>}
                {!result.result.passed && (
                  <Button variant="outline" onClick={() => setMode("watch")}>
                    <RotateCcw aria-hidden />
                    {t("test.watchAgain")}
                  </Button>
                )}
                <Button variant={result.result.passed ? "default" : "ghost"} onClick={() => navigate(to("/training"))}>
                  {t("test.backToList")}
                </Button>
              </div>
            </Card>

            <Card className="p-5 sm:p-6">
              <SectionHeader>{t("test.review")}</SectionHeader>
              <ol className="divide-y divide-border">
                {test.questions.map((q, i) => {
                  const ok = result.result.byQuestion[q.id];
                  return (
                    <li key={q.id} className="flex items-start gap-3 py-3 first:pt-0 last:pb-0">
                      <span className={cn("mt-0.5 shrink-0", ok ? "text-success" : "text-destructive")}>
                        {ok ? <CheckCircle2 className="h-4 w-4" aria-hidden /> : <XCircle className="h-4 w-4" aria-hidden />}
                      </span>
                      <span className="min-w-0 flex-1 text-sm text-foreground">
                        <span className="tabular-nums text-muted-foreground">{i + 1}. </span>
                        {q.prompt[lang]}
                      </span>
                      <StatusBadge tone={ok ? "success" : "destructive"} label={t(ok ? "test.review.right" : "test.review.wrong")} className="shrink-0" />
                    </li>
                  );
                })}
              </ol>
            </Card>
          </div>
        )}

        {stage === "done" && (
          <Card className="border-success/50 p-5 animate-fade-in motion-reduce:animate-none sm:p-6">
            <div className="flex items-start gap-4">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-success/10 text-success">
                <ShieldCheck className="h-5 w-5" aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-medium tracking-tight text-foreground">{t("done.title")}</h2>
                {record.certifiedUntil && (
                  <p className="mt-1 text-sm font-medium text-success">{t("done.certified", { date: formatDate(record.certifiedUntil, lang, true) })}</p>
                )}
                <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted-foreground">
                  {record.completedAt && <span>{t("done.completedOn", { date: formatDate(record.completedAt, lang, true) })}</span>}
                  {attempt?.passed && <span className="tabular-nums">{t("mt.score", { score: attempt.score })}</span>}
                </p>
                {!test && <p className="mt-2 text-sm text-muted-foreground">{t("done.noTest")}</p>}
              </div>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button onClick={() => navigate(to("/training"))}>{t("test.backToList")}</Button>
              <Button variant="outline" onClick={() => setMode("watch")}>
                <RotateCcw aria-hidden />
                {t("test.watchAgain")}
              </Button>
            </div>
            {record.attempts.length > 0 && <OptionOnly block className="mt-5"><AttemptList attempts={record.attempts} /></OptionOnly>}
          </Card>
        )}
      </div>
    </>
  );
};

/** Every attempt on record, newest first: a fail stays on record after a pass. */
const AttemptList = ({ attempts }: { attempts: Attempt[] }) => {
  const { t, lang } = useT();
  if (!attempts.length) return null;
  return (
    <div className="mt-5 border-t border-border pt-4">
      <SectionHeader>{t("test.attempts")}</SectionHeader>
      <ul className="space-y-1.5">
        {[...attempts].reverse().map((a) => (
          <li key={a.date} className="flex items-center justify-between gap-3 text-sm">
            <span className="tabular-nums text-foreground">{t("test.attempt.line", { date: formatDateTime(a.date, lang), score: a.score })}</span>
            <StatusBadge tone={a.passed ? "success" : "warning"} label={t(a.passed ? "test.attempt.pass" : "test.attempt.fail")} />
          </li>
        ))}
      </ul>
    </div>
  );
};

/** The end test: every question on one page, sized for a phone, submitted once all are answered. */
const TestForm = ({
  training,
  lang,
  onSubmit,
  onCancel,
}: {
  training: Training;
  lang: Lang;
  onSubmit: (answers: Record<string, string[]>) => void;
  onCancel: () => void;
}) => {
  const { t } = useT();
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const test = training.endTest;
  if (!test) return null;
  const answered = test.questions.filter((q) => (answers[q.id] ?? []).length > 0).length;

  return (
    <div className="space-y-4">
      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-medium tracking-tight text-foreground">{t("test.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("test.intro", { n: test.questions.length, passing: test.passingPercent })}</p>
      </Card>
      {test.questions.map((q, i) => (
        <Card key={q.id} className="p-4 sm:p-5">
          <QuestionCard
            question={q}
            lang={lang}
            eyebrow={t("q.number", { n: i + 1, total: test.questions.length })}
            value={answers[q.id] ?? []}
            onChange={(ids) => setAnswers((prev) => ({ ...prev, [q.id]: ids }))}
          />
        </Card>
      ))}
      <Card className="flex flex-wrap items-center gap-3 p-4 sm:p-5">
        <span className="text-sm tabular-nums text-muted-foreground" aria-live="polite">
          {t("test.answered", { done: answered, total: test.questions.length })}
        </span>
        <div className="ml-auto flex flex-wrap gap-3">
          <Button variant="ghost" onClick={onCancel}>
            {t("test.cancel")}
          </Button>
          <Button onClick={() => onSubmit(answers)} disabled={answered < test.questions.length}>
            {t("test.submit")}
          </Button>
        </div>
      </Card>
    </div>
  );
};
