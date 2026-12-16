import { useEffect, useRef, useState, type ReactNode } from "react";
import { Check, Languages, Lightbulb, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { ProtoLabel } from "@/components/ProtoLabel";
import { QuestionEditor } from "@/components/training/QuestionEditor";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  addSuggestedTestQuestions,
  blankQuestion,
  hasVideo,
  needsTranslation,
  nextQuestionId,
  PASSING_OPTIONS,
  removeTestQuestion,
  setEndTest,
  upsertTestQuestion,
  type Lang,
  type Question,
  type Training,
} from "@/domain";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

/**
 * Pieces of the Create a training screen (spec 4.2): the numbered section
 * card, the read-only summary of a question, and the end test. Each takes the draft and an `update`
 * function; nothing here saves on its own.
 */

export type UpdateDraft = (fn: (draft: Training) => Training) => void;

/** How long the staged "Writing questions" step takes, in ms. */
const WRITE_MS = 1100;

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
// 3. End test
// ---------------------------------------------------------------------------

export const EndTestSection = ({ draft, lang, update }: { draft: Training; lang: Lang; update: UpdateDraft }) => {
  const { t } = useT();
  const [editing, setEditing] = useState<Question | null>(null);
  const test = draft.endTest;
  // Switching the end test on writes a few questions from the transcript (staged; Chat J).
  const [writing, setWriting] = useState(false);
  const timer = useRef<number>();
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const toggle = (on: boolean) => {
    window.clearTimeout(timer.current);
    update((d) => setEndTest(d, on));
    setWriting(on && hasVideo(draft));
    if (on && hasVideo(draft)) {
      timer.current = window.setTimeout(() => {
        update((d) => (d.endTest && d.endTest.questions.length === 0 ? addSuggestedTestQuestions(d) : d));
        setWriting(false);
      }, WRITE_MS);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Switch id="ct-test-on" checked={Boolean(test)} onCheckedChange={toggle} />
        <Label htmlFor="ct-test-on" className="text-sm font-medium">{t("ct.test.toggle")}</Label>
      </div>

      {test && (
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

          {writing && (
            <p role="status" className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-ai/50 bg-ai/5 px-3 py-4 text-sm text-foreground" data-testid="ct-test-writing">
              <Loader2 className="h-4 w-4 animate-spin text-ai motion-reduce:animate-none" aria-hidden />
              {t("ct.test.writing")}
              <ProtoLabel kind="newService" />
            </p>
          )}
          {test.questions.length === 0 && !editing && !writing && (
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
                    <p className="mb-1 flex flex-wrap items-center gap-2 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      {t("q.number", { n: i + 1, total: test.questions.length })}
                      {q.suggested && (
                        <span className="inline-flex flex-wrap gap-1.5 normal-case tracking-normal" data-testid="ct-test-suggested">
                          <ProtoLabel kind="simulated" />
                          <ProtoLabel kind="newService" />
                        </span>
                      )}
                    </p>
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
              {/* Starts as True / False: the quickest question to write by hand. */}
              <Button size="sm" variant="outline" onClick={() => setEditing(blankQuestion(nextQuestionId(draft, "t"), "trueFalse"))}>
                <Plus aria-hidden />
                {t("ct.test.add")}
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
