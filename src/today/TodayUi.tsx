import { useEffect, useState, type ReactNode } from "react";
import { Link, type To } from "react-router-dom";
import { cn } from "@/lib/utils";

/**
 * Building blocks for the Today side: the current BarnVista look, rebuilt from
 * scratch in this stack (no markup or stylesheets are copied from the source).
 * Everything here lives inside `[data-view="today"]`, which carries its own
 * tokens (see index.css), so the usual token classes render in today's colors.
 * Do not improve these: the point is a faithful "before".
 */

/** A panel with the purple header bar (title, optional icon). */
export const TodayCard = ({
  title,
  icon,
  children,
  className,
}: {
  title: ReactNode;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) => (
  <section className={cn("rounded border border-border bg-card shadow-sm", className)}>
    <header className="flex items-center gap-2 rounded-t bg-primary px-3 py-2 text-primary-foreground">
      {icon}
      <p className="text-base font-semibold">{title}</p>
    </header>
    <div className="p-4">{children}</div>
  </section>
);

/** Table classes for the wide, bordered tables of the current app. */
export const todayTable = "w-full min-w-[860px] border-collapse text-sm";
export const todayTh = "border-b-2 border-border px-3 py-2 text-left font-semibold text-foreground whitespace-nowrap";
export const todayTd = "border-b border-border px-3 py-2 align-top";

/** A text link in today's orange. */
export const todayLink = "text-link hover:underline focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-link";

/** The small bordered button of the current app. */
export const todayButton =
  "inline-flex items-center rounded border border-border bg-card px-3 py-1.5 text-sm text-foreground hover:border-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary";
export const todayButtonPrimary =
  "inline-flex items-center rounded border border-primary bg-primary px-3 py-1.5 text-sm text-primary-foreground hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40";

/**
 * The fidelity note under every Today screen (D7), rendered by the Today
 * shell. `checked` is for the screens seen on the recording of the live
 * application (call of 2026-12-11): Site Dashboard, Protocol / Training,
 * Training / Testing and Take Test. Every other screen is still rebuilt from
 * the code alone and says so.
 */
export const TodayFootnote = ({ checked = false }: { checked?: boolean }) => (
  <p className="mt-3 text-center text-xs text-muted-foreground">
    {checked
      ? "Rebuilt from the current application's screens; labels and layout checked against a recording of the live application (2026-12-11)."
      : "Rebuilt from the current application's screens; layout pending a check against live screenshots."}
  </p>
);

/**
 * The "Select Language" dropdown in the live application's footer: a Google
 * page-translation widget, which is all the Spanish the current BarnVista
 * offers. The prototype does not call the translation service; picking a
 * language explains what happens today.
 */
export const TodaySelectLanguage = () => {
  const [picked, setPicked] = useState("");
  return (
    <div className="mt-2 flex flex-col items-center gap-1 text-xs text-muted-foreground">
      <label className="inline-flex items-center gap-2">
        <span className="sr-only">Select Language</span>
        <select value={picked} onChange={(e) => setPicked(e.target.value)} className={cn(todayInput, "h-7 text-xs")}>
          <option value="">Select Language</option>
          <option>Spanish</option>
          <option>French</option>
          <option>German</option>
          <option>Portuguese</option>
        </select>
        <span>Powered by Google Translate</span>
      </label>
      {picked && (
        <p role="status" className="max-w-xl text-center italic">
          In BarnVista today this dropdown runs the whole page through Google's machine translation in the browser. There is no Spanish
          content, no translated screens and no language preference per employee. The prototype does not call the service.
        </p>
      )}
    </div>
  );
};

/** Form controls in today's plain style. */
export const todayInput =
  "h-8 rounded border border-border bg-card px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary disabled:bg-muted disabled:text-muted-foreground";
export const todayLabel = "text-sm font-semibold text-foreground";

/**
 * A pop-up in today's style (Testing History, and the notes that stand in for
 * a document or an outside video opening in another tab). Rendered in place,
 * inside the Today theme, rather than through the shadcn dialog (which renders
 * outside it). Closes on Escape, on the backdrop and on the Close button.
 */
export const TodayPopup = ({
  title,
  onClose,
  children,
  wide = false,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/50 p-4 pt-20" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === "string" ? title : undefined}
        onClick={(e) => e.stopPropagation()}
        className={cn("w-full rounded border border-border bg-card shadow-lg", wide ? "max-w-3xl" : "max-w-lg")}
      >
        <header className="flex items-center justify-between gap-3 rounded-t bg-primary px-3 py-2 text-primary-foreground">
          <p className="text-base font-semibold">{title}</p>
          <button
            type="button"
            onClick={onClose}
            autoFocus
            className="rounded px-2 py-0.5 text-sm hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Close
          </button>
        </header>
        <div className="overflow-x-auto p-4 text-sm text-foreground">{children}</div>
      </div>
    </div>
  );
};

/**
 * The step strip for a D12 walk: where one Modernized screen replaces several
 * of today's, the Today side walks the real sequence and this strip says where
 * you are ("Step 2 of 3: Protocol / Training") with Back / Next. It is the
 * prototype's own annotation, not part of the current application, so it is
 * drawn apart from today's chrome (dashed outline).
 */
export const TodayStepStrip = ({
  steps,
  current,
  note,
}: {
  steps: { label: string; to: To }[];
  /** Index of the current step. */
  current: number;
  /** A short line on what the walk shows ("Today an employee's training is spread over three screens."). */
  note?: ReactNode;
}) => {
  const back = steps[current - 1];
  const next = steps[current + 1];
  return (
    <nav aria-label="Today's path through these screens" className="mb-4 rounded border border-dashed border-primary/60 bg-primary/5 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <p className="font-semibold text-foreground">
          Step {current + 1} of {steps.length}: {steps[current].label}
        </p>
        <ol className="flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
          {steps.map((step, i) => (
            <li key={step.label} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden>→</span>}
              {i === current ? (
                <span aria-current="step" className="font-semibold text-foreground">{step.label}</span>
              ) : (
                <Link to={step.to} className={todayLink}>{step.label}</Link>
              )}
            </li>
          ))}
        </ol>
        <span className="ml-auto flex gap-2">
          {back ? <Link to={back.to} className={todayButton}>Back</Link> : <span className={cn(todayButton, "opacity-40")} aria-disabled="true">Back</span>}
          {next ? <Link to={next.to} className={todayButtonPrimary}>Next</Link> : <span className={cn(todayButtonPrimary, "opacity-40")} aria-disabled="true">Next</span>}
        </span>
      </div>
      {note && <p className="mt-1 text-xs text-muted-foreground">{note}</p>}
    </nav>
  );
};
