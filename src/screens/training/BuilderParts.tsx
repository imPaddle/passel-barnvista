import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Clock, Languages, Lightbulb, Pencil, Plus, Sparkles, Trash2, X } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { QuestionEditor } from "@/components/training/QuestionEditor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  acceptSuggestion,
  addBreakpoint,
  addSuggestedTestQuestions,
  blankQuestion,
  freeSlot,
  lineBefore,
  moveBreakpoint,
  needsTranslation,
  nextQuestionId,
  PASSING_OPTIONS,
  removeBreakpoint,
  removeTestQuestion,
  setBreakpointQuestion,
  setEndTest,
  slotToMoveTo,
  upsertTestQuestion,
  type Breakpoint,
  type Lang,
  type Question,
  type Training,
} from "@/domain";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { formatClock, useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Pieces of the Create a training screen (spec 4.2): the numbered section
 * card, the read-only summary of a question, the in-video question points on
 * their timeline, and the end test. Each takes the draft and an `update`
 * function; nothing here saves on its own.
 */

export type UpdateDraft = (fn: (draft: Training) => Training) => void;

/** One numbered section of the builder. The number turns into a tick once the section has what it needs. */
export const BuilderSection = ({
  n,
  title,
  hint,
  done,
  badge,
  children,
}: {
  n: number;
  title: string;
  hint?: ReactNode;
  done: boolean;
  badge?: ReactNode;
  children: ReactNode;
}) => (
  <Card className="p-4 sm:p-5">
    <section aria-labelledby={`ct-section-${n}`}>
      <div className="mb-4 flex items-start gap-3">
        <span
          aria-hidden
          className={cn(
            "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums transition-colors motion-reduce:transition-none",
            done ? "bg-success text-success-foreground" : "bg-brand text-brand-foreground",
          )}
        >
          {done ? <Check className="h-4 w-4" /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={`ct-section-${n}`} className="text-base font-medium tracking-tight text-foreground">{title}</h2>
          {hint && <p className="mt-0.5 text-sm text-muted-foreground">{hint}</p>}
        </div>
        {badge}
      </div>
      {children}
    </section>
  </Card>
);

export const SimulatedBadge = () => {
  const { t } = useT();
  return <StatusBadge tone="ai" label={<span className="inline-flex items-center gap-1"><Sparkles className="h-3 w-3" aria-hidden />{t("common.simulated")}</span>} />;
};

/** A question as the uploader reviews it: the prompt, its choices with the right ones ticked, and the explanation. */
export const QuestionSummary = ({ question, lang }: { question: Question; lang: Lang }) => {
  const { t } = useT();
  return (
    <div className="min-w-0">
      <p className="text-sm font-medium text-foreground text-balance">{question.prompt[lang]}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{t(`qe.type.${question.type}` as StringKey)}</p>
      <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
        {question.choices.map((choice) => {
          const correct = question.correctChoiceIds.includes(choice.id);
          return (
            <li key={choice.id} className={cn("flex items-start gap-1.5", correct ? "font-medium text-foreground" : "text-muted-foreground")}>
              {correct ? <Check className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden /> : <span aria-hidden className="mt-2 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/50 mx-1.5" />}
              <span className="min-w-0">
                {choice.text[lang]}
                {correct && <span className="sr-only"> ({t("q.mark.correct")})</span>}
              </span>
            </li>
          );
        })}
      </ul>
      {question.explanation && (
        <p className="mt-2 flex items-start gap-1.5 text-sm text-muted-foreground">
          <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-gold" aria-hidden />
          <span><span className="font-medium text-foreground">{t("ct.q.ifWrong")}</span> {question.explanation[lang]}</span>
        </p>
      )}
      {needsTranslation(question) && (
        <p className="mt-2 flex items-start gap-1.5 text-xs text-warning">
          <Languages className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
          {t("ct.q.oneLanguage")}
        </p>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 3. In-video questions
// ---------------------------------------------------------------------------

type Point = Breakpoint & { suggested: boolean };

export const InVideoQuestions = ({ draft, lang, update }: { draft: Training; lang: Lang; update: UpdateDraft }) => {
  const { t } = useT();
  const [editing, setEditing] = useState<string | null>(null);
  /** A question being written from scratch; it joins the video on Save. */
  const [adding, setAdding] = useState<Question | null>(null);

  const duration = draft.video.durationSeconds;
  const points: Point[] = [
    ...draft.breakpoints.map((b) => ({ ...b, suggested: false })),
    ...(draft.builder?.suggestions ?? []).map((b) => ({ ...b, suggested: true })),
  ].sort((a, b) => a.time - b.time);
  const canAdd = freeSlot(draft) !== null;

  return (
    <div className="space-y-4">
      {/* The timeline: where the video will pause. The list below says the same in words. */}
      <div aria-hidden className="px-1">
        <div className="relative h-2 rounded-full bg-muted">
          {points.map((p) => (
            <span
              key={p.id}
              style={{ left: `${(p.time / duration) * 100}%` }}
              className={cn(
                "absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-background",
                p.suggested ? "bg-gold" : "bg-brand",
              )}
            />
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted-foreground">
          <span>0:00</span>
          <span className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-brand" />{t("ct.iv.legend.accepted")}</span>
            <span className="inline-flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-gold" />{t("ct.iv.legend.suggested")}</span>
          </span>
          <span>{formatClock(duration)}</span>
        </div>
      </div>

      {points.length === 0 && !adding && <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">{t("ct.iv.none")}</p>}

      <ul className="space-y-3">
        {points.map((p) => {
          const earlier = slotToMoveTo(draft, p.id, -1);
          const later = slotToMoveTo(draft, p.id, 1);
          return (
            <li key={p.id} data-testid="ct-point" className={cn("rounded-lg border p-3 sm:p-4", p.suggested ? "border-dashed border-gold/70 bg-gold/5" : "border-border bg-card")}>
              <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="inline-flex items-center gap-1.5 text-sm font-semibold tabular-nums text-foreground">
                  <Clock className="h-4 w-4 text-muted-foreground" aria-hidden />
                  {t("ct.iv.pauseAt", { time: formatClock(p.time) })}
                </span>
                {p.suggested ? <StatusBadge tone="ai" label={t("ct.iv.suggested")} /> : <StatusBadge tone="success" label={t("ct.iv.accepted")} />}
              </div>
              <p className="mb-3 border-l-2 border-border pl-2.5 text-xs italic text-muted-foreground">
                {t("ct.iv.after")} “{lineBefore(draft, p.time, lang)}”
              </p>

              {editing === p.id ? (
                <QuestionEditor
                  question={p.question}
                  lang={lang}
                  withExplanation
                  onCancel={() => setEditing(null)}
                  onSave={(q) => {
                    update((d) => setBreakpointQuestion(d, p.id, q));
                    setEditing(null);
                  }}
                />
              ) : (
                <>
                  <QuestionSummary question={p.question} lang={lang} />
                  <div className="mt-3 flex flex-wrap gap-2">
                    {p.suggested && (
                      <Button size="sm" onClick={() => update((d) => acceptSuggestion(d, p.id))}>
                        <Check aria-hidden />
                        {t("ct.iv.accept")}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => setEditing(p.id)}>
                      <Pencil aria-hidden />
                      {t("ct.edit")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={earlier === null} onClick={() => update((d) => moveBreakpoint(d, p.id, -1))} aria-label={t("ct.iv.earlier.label", { time: formatClock(p.time) })}>
                      <ArrowUp aria-hidden />
                      {t("ct.iv.earlier")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={later === null} onClick={() => update((d) => moveBreakpoint(d, p.id, 1))} aria-label={t("ct.iv.later.label", { time: formatClock(p.time) })}>
                      <ArrowDown aria-hidden />
                      {t("ct.iv.later")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => update((d) => removeBreakpoint(d, p.id))}>
                      {p.suggested ? <X aria-hidden /> : <Trash2 aria-hidden />}
                      {t(p.suggested ? "ct.iv.dismiss" : "ct.remove")}
                    </Button>
                  </div>
                </>
              )}
            </li>
          );
        })}
      </ul>

      {adding ? (
        <QuestionEditor
          question={adding}
          lang={lang}
          withExplanation
          onCancel={() => setAdding(null)}
          onSave={(q) => {
            update((d) => addBreakpoint(d, q));
            setAdding(null);
          }}
        />
      ) : (
        <div>
          <Button variant="outline" size="sm" disabled={!canAdd} onClick={() => setAdding(blankQuestion(nextQuestionId(draft, "v")))}>
            <Plus aria-hidden />
            {t("ct.iv.add")}
          </Button>
          {!canAdd && <p className="mt-1.5 text-xs text-muted-foreground">{t("ct.iv.full")}</p>}
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 4. End test
// ---------------------------------------------------------------------------

export const EndTestSection = ({ draft, lang, update }: { draft: Training; lang: Lang; update: UpdateDraft }) => {
  const { t } = useT();
  const [editing, setEditing] = useState<Question | null>(null);
  const test = draft.endTest;
  const suggestions = draft.builder?.testSuggestions ?? [];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Switch id="ct-test-on" checked={Boolean(test)} onCheckedChange={(on) => update((d) => setEndTest(d, on))} />
        <Label htmlFor="ct-test-on" className="text-sm font-medium">{t("ct.test.toggle")}</Label>
      </div>

      {!test ? (
        <p className="text-sm text-muted-foreground">{t("ct.test.off")}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Label htmlFor="ct-passing" className="text-sm">{t("ct.test.passing")}</Label>
            <Select value={String(test.passingPercent)} onValueChange={(v) => update((d) => (d.endTest ? { ...d, endTest: { ...d.endTest, passingPercent: Number(v) } } : d))}>
              <SelectTrigger id="ct-passing" className="w-28">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PASSING_OPTIONS.map((p) => (
                  <SelectItem key={p} value={String(p)}>{p}%</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <span className="text-sm text-muted-foreground">{t("ct.test.passingHelp")}</span>
          </div>

          {test.questions.length === 0 && !editing && (
            <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-sm text-muted-foreground">{t("ct.test.none")}</p>
          )}

          <ol className="space-y-3">
            {test.questions.map((q, i) => (
              <li key={q.id} data-testid="ct-test-question" className="rounded-lg border border-border bg-card p-3 sm:p-4">
                {editing?.id === q.id ? (
                  <QuestionEditor
                    question={q}
                    lang={lang}
                    onCancel={() => setEditing(null)}
                    onSave={(next) => {
                      update((d) => upsertTestQuestion(d, next));
                      setEditing(null);
                    }}
                  />
                ) : (
                  <>
                    <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("q.number", { n: i + 1, total: test.questions.length })}</p>
                    <QuestionSummary question={q} lang={lang} />
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button size="sm" variant="outline" onClick={() => setEditing(q)}>
                        <Pencil aria-hidden />
                        {t("ct.edit")}
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => update((d) => removeTestQuestion(d, q.id))}>
                        <Trash2 aria-hidden />
                        {t("ct.remove")}
                      </Button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ol>

          {editing && !test.questions.some((q) => q.id === editing.id) ? (
            <QuestionEditor
              question={editing}
              lang={lang}
              onCancel={() => setEditing(null)}
              onSave={(next) => {
                update((d) => upsertTestQuestion(d, next));
                setEditing(null);
              }}
            />
          ) : (
            <div className="flex flex-wrap gap-2">
              {suggestions.length > 0 && (
                <Button size="sm" onClick={() => update(addSuggestedTestQuestions)}>
                  <Sparkles aria-hidden />
                  {t("ct.test.addSuggested", { n: suggestions.length })}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setEditing(blankQuestion(nextQuestionId(draft, "t")))}>
                <Plus aria-hidden />
                {t("ct.test.add")}
              </Button>
            </div>
          )}
          {suggestions.length > 0 && <p className="text-xs text-muted-foreground">{t("ct.test.suggestedNote")}</p>}
        </>
      )}
    </div>
  );
};
