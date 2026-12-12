import { useId, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/Field";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { addChoice, finishQuestion, MAX_CHOICES, questionProblems, withQuestionType, type Lang, type Question, type QuestionType } from "@/domain";
import { useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

const TYPES: QuestionType[] = ["multipleChoice", "trueFalse", "multiSelect"];

/**
 * The editor for one training question (multiple choice, true / false or
 * multi-select), used by Create a training for in-video questions and for the
 * end test. It edits a local copy and hands back a tidied question on Save.
 *
 * Text is held in English and Spanish. The editor shows one language at a
 * time (the switch at the top); text written in only one language is shown in
 * both until it is translated. `withExplanation` adds the "why that was wrong"
 * line shown after a wrong answer to an in-video question.
 */
export const QuestionEditor = ({
  question,
  lang: initialLang,
  withExplanation = false,
  onSave,
  onCancel,
  className,
}: {
  question: Question;
  /** The language the editor opens in. */
  lang: Lang;
  withExplanation?: boolean;
  onSave: (question: Question) => void;
  onCancel: () => void;
  className?: string;
}) => {
  const { t } = useT();
  const uid = useId();
  const [draft, setDraft] = useState<Question>(question);
  const [lang, setLang] = useState<Lang>(initialLang);
  const [tried, setTried] = useState(false);

  const problems = questionProblems(draft);
  const multi = draft.type === "multiSelect";
  const fixedChoices = draft.type === "trueFalse";

  const setChoiceText = (id: string, text: string) =>
    setDraft((q) => ({ ...q, choices: q.choices.map((c) => (c.id === id ? { ...c, text: { ...c.text, [lang]: text } } : c)) }));
  const toggleCorrect = (id: string) =>
    setDraft((q) => ({
      ...q,
      correctChoiceIds: multi ? (q.correctChoiceIds.includes(id) ? q.correctChoiceIds.filter((c) => c !== id) : [...q.correctChoiceIds, id]) : [id],
    }));
  const removeChoice = (id: string) =>
    setDraft((q) => ({ ...q, choices: q.choices.filter((c) => c.id !== id), correctChoiceIds: q.correctChoiceIds.filter((c) => c !== id) }));

  const save = () => {
    setTried(true);
    if (problems.length === 0) onSave(finishQuestion(draft));
  };

  return (
    <div className={cn("space-y-4 rounded-lg border border-brand/40 bg-brand/5 p-4", className)}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Field label={t("qe.type")} htmlFor={`${uid}-type`} className="min-w-44 flex-1 sm:max-w-60">
          <Select value={draft.type} onValueChange={(v) => setDraft((q) => withQuestionType(q, v as QuestionType))}>
            <SelectTrigger id={`${uid}-type`}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TYPES.map((type) => (
                <SelectItem key={type} value={type}>{t(`qe.type.${type}` as StringKey)}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <SegmentedSwitch<Lang>
          ariaLabel={t("qe.lang")}
          value={lang}
          onChange={setLang}
          size="md"
          options={[
            { value: "en", label: "English" },
            { value: "es", label: "Español" },
          ]}
        />
      </div>

      <Field
        label={t("qe.prompt")}
        htmlFor={`${uid}-prompt`}
        error={tried && problems.includes("prompt") ? t("qe.error.prompt") : undefined}
      >
        <Textarea
          id={`${uid}-prompt`}
          rows={2}
          lang={lang}
          value={draft.prompt[lang]}
          onChange={(e) => setDraft((q) => ({ ...q, prompt: { ...q.prompt, [lang]: e.target.value } }))}
        />
      </Field>

      <fieldset className="min-w-0 space-y-2">
        <legend className="mb-1.5 text-sm font-medium text-foreground">{t("qe.choices")}</legend>
        <p className="text-xs text-muted-foreground">{t(multi ? "qe.choices.helpMulti" : "qe.choices.helpOne")}</p>
        {draft.choices.map((choice, i) => {
          const correct = draft.correctChoiceIds.includes(choice.id);
          return (
            <div key={choice.id} className="flex items-center gap-2">
              <label className="flex shrink-0 items-center gap-1.5 text-xs text-muted-foreground">
                {multi ? (
                  <Checkbox checked={correct} onCheckedChange={() => toggleCorrect(choice.id)} aria-label={t("qe.correctFor", { n: i + 1 })} />
                ) : (
                  <input
                    type="radio"
                    name={`${uid}-correct`}
                    checked={correct}
                    onChange={() => toggleCorrect(choice.id)}
                    aria-label={t("qe.correctFor", { n: i + 1 })}
                    className="h-4 w-4 accent-[hsl(var(--brand))] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
                  />
                )}
              </label>
              {fixedChoices ? (
                <span className="flex h-10 min-w-0 flex-1 items-center rounded-md border border-border bg-muted/40 px-3 text-sm text-foreground">{choice.text[lang]}</span>
              ) : (
                <Input
                  lang={lang}
                  value={choice.text[lang]}
                  onChange={(e) => setChoiceText(choice.id, e.target.value)}
                  placeholder={t("qe.choice.placeholder", { n: i + 1 })}
                  aria-label={t("qe.choice.label", { n: i + 1 })}
                  className="min-w-0 flex-1"
                />
              )}
              {!fixedChoices && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="shrink-0"
                  disabled={draft.choices.length <= 2}
                  onClick={() => removeChoice(choice.id)}
                  aria-label={t("qe.choice.remove", { n: i + 1 })}
                >
                  <Trash2 aria-hidden />
                </Button>
              )}
            </div>
          );
        })}
        {!fixedChoices && draft.choices.length < MAX_CHOICES && (
          <Button type="button" variant="outline" size="sm" onClick={() => setDraft(addChoice)}>
            <Plus aria-hidden />
            {t("qe.choice.add")}
          </Button>
        )}
        {tried && problems.includes("choices") && <p className="text-xs text-destructive">{t("qe.error.choices")}</p>}
        {tried && problems.includes("correct") && <p className="text-xs text-destructive">{t("qe.error.correct")}</p>}
      </fieldset>

      {withExplanation && (
        <Field label={t("qe.explanation")} htmlFor={`${uid}-why`} help={t("qe.explanation.help")}>
          <Textarea
            id={`${uid}-why`}
            rows={2}
            lang={lang}
            value={draft.explanation?.[lang] ?? ""}
            onChange={(e) => setDraft((q) => ({ ...q, explanation: { en: q.explanation?.en ?? "", es: q.explanation?.es ?? "", [lang]: e.target.value } }))}
          />
        </Field>
      )}

      <p className="text-xs text-muted-foreground">{t("qe.oneLanguageNote")}</p>

      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={save}>{t("qe.save")}</Button>
        <Button type="button" variant="outline" onClick={onCancel}>{t("qe.cancel")}</Button>
      </div>
    </div>
  );
};
