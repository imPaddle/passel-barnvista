import { Check, X } from "lucide-react";
import type { Lang, Question } from "@/domain";
import { useT, type StringKey } from "@/i18n";
import { cn } from "@/lib/utils";

export type ChoiceMark = "correct" | "wrong";

/**
 * One training question (multiple choice, true / false or multi-select) as a
 * set of large, phone-friendly choice buttons. Controlled: `value` is the
 * picked choice ids. `marks` paints individual choices right or wrong after an
 * answer has been checked. Used by the in-video questions, the end test and
 * the answer review; the builder (Create a training) previews with it too.
 */
export const QuestionCard = ({
  question,
  lang,
  value,
  onChange,
  disabled = false,
  marks,
  eyebrow,
  className,
}: {
  question: Question;
  lang: Lang;
  value: string[];
  onChange?: (choiceIds: string[]) => void;
  disabled?: boolean;
  marks?: Record<string, ChoiceMark>;
  /** Small line above the prompt ("Question 2 of 5", "Practice question"). */
  eyebrow?: string;
  className?: string;
}) => {
  const { t } = useT();
  const multi = question.type === "multiSelect";

  const toggle = (id: string) => {
    if (!onChange) return;
    if (multi) onChange(value.includes(id) ? value.filter((v) => v !== id) : [...value, id]);
    else onChange([id]);
  };

  return (
    <fieldset className={cn("min-w-0", className)}>
      <legend className="mb-3 w-full">
        {eyebrow && <span className="mb-1 block text-xs font-medium uppercase tracking-wider text-muted-foreground">{eyebrow}</span>}
        <span className="block text-base font-medium text-foreground text-balance">{question.prompt[lang]}</span>
        <span className="mt-1 block text-xs text-muted-foreground">{t(`q.type.${question.type}` as StringKey)}</span>
      </legend>
      <div role={multi ? "group" : "radiogroup"} aria-label={question.prompt[lang]} className="grid gap-2">
        {question.choices.map((choice) => {
          const selected = value.includes(choice.id);
          const mark = marks?.[choice.id];
          return (
            <button
              key={choice.id}
              type="button"
              role={multi ? "checkbox" : "radio"}
              aria-checked={selected}
              disabled={disabled}
              onClick={() => toggle(choice.id)}
              className={cn(
                "flex min-h-12 w-full items-center gap-3 rounded-lg border bg-card px-3.5 py-2.5 text-left text-sm text-foreground",
                "transition-colors motion-reduce:transition-none",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                "disabled:cursor-default",
                mark === "correct" ? "border-success/60 bg-success/10"
                : mark === "wrong" ? "border-destructive/60 bg-destructive/10"
                : selected ? "border-brand bg-brand/5"
                : "border-border enabled:hover:border-brand/40 enabled:hover:bg-muted/50",
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "flex h-5 w-5 shrink-0 items-center justify-center border",
                  multi ? "rounded" : "rounded-full",
                  mark === "correct" ? "border-success bg-success text-success-foreground"
                  : mark === "wrong" ? "border-destructive bg-destructive text-destructive-foreground"
                  : selected ? "border-brand bg-brand text-brand-foreground"
                  : "border-muted-foreground/50",
                )}
              >
                {mark === "wrong" ? <X className="h-3.5 w-3.5" /> : (selected || mark === "correct") && <Check className="h-3.5 w-3.5" />}
              </span>
              <span className="min-w-0 flex-1">{choice.text[lang]}</span>
              {mark && <span className="sr-only">{t(mark === "correct" ? "q.mark.correct" : "q.mark.wrong")}</span>}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
};
