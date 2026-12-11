import { useState } from "react";
import { FileText, Video } from "lucide-react";
import {
  attemptAnswers,
  averageScore,
  fullName,
  isCorrectAnswer,
  markAsRead,
  readRequirements,
  todayTitle,
  trainersFor,
  updateDomain,
  withAssignment,
  type Assignment,
  type Attempt,
  type DemoState,
  type Person,
  type Training,
} from "@/domain";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayPopup, todayButton, todayInput, todayLink, todayTd, todayTh } from "@/today/TodayUi";

/**
 * Pieces shared by the Today side of the training screens (Activity Alerts,
 * Protocol / Training, Training / Testing, Take Test). Labels and order follow
 * the current application; nothing here is improved.
 */

/**
 * The "Read" controls of a Protocol/Training row: the Last 4 SSN box and the
 * Trainer dropdown when the document asks for them, then Mark As Read.
 * Nothing checks that the document or the video was opened, as today.
 */
export const MarkAsReadControls = ({ state, person, training, assignment }: { state: DemoState; person: Person; training: Training; assignment: Assignment }) => {
  const [trainerId, setTrainerId] = useState("");
  const needs = readRequirements(training);
  const trainers = trainersFor(state, person);
  const id = `read-${assignment.id}`;

  return (
    <div className="flex flex-col items-start gap-1.5">
      {needs.ssn && (
        <label className="flex items-center gap-1.5 whitespace-nowrap text-sm">
          Last 4 SSN:
          {/* The box is shown because the current screen has it; the prototype never collects it. */}
          <input type="text" disabled maxLength={4} aria-describedby={`${id}-ssn`} className={cn(todayInput, "w-16")} />
        </label>
      )}
      {needs.ssn && (
        <span id={`${id}-ssn`} className="text-xs italic text-muted-foreground">
          Disabled in the prototype: no SSN digits are collected.
        </span>
      )}
      {needs.trainer && (
        <label className="flex items-center gap-1.5 whitespace-nowrap text-sm">
          Trainer:
          <select value={trainerId} onChange={(e) => setTrainerId(e.target.value)} className={cn(todayInput, "max-w-40")}>
            <option value="">Select</option>
            {trainers.map((p) => (
              <option key={p.id} value={p.id}>{fullName(p)}</option>
            ))}
          </select>
        </label>
      )}
      <button
        type="button"
        className={todayButton}
        onClick={() => updateDomain((s) => withAssignment(s, assignment.id, (a) => markAsRead(a, training, trainerId || null)))}
      >
        Mark As Read
      </button>
    </div>
  );
};

/**
 * The document and video icons of a row. Today the first opens the file in a
 * new browser tab and the second opens an outside video site; the prototype
 * says so in a pop-up instead of leaving the page.
 */
export const DocumentIcons = ({ title, video = true }: { title: string; video?: boolean }) => {
  const [open, setOpen] = useState<"document" | "video" | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button type="button" onClick={() => setOpen("document")} aria-label={`View document: ${title}`} title="View Document" className={cn(todayLink, "inline-block")}>
        <FileText className="h-4 w-4" aria-hidden />
      </button>
      {video && (
        <button type="button" onClick={() => setOpen("video")} aria-label={`Open video: ${title}`} title="Video" className={cn(todayLink, "inline-block")}>
          <Video className="h-4 w-4" aria-hidden />
        </button>
      )}
      {open && (
        <TodayPopup title={open === "document" ? "Document" : "Video"} onClose={() => setOpen(null)}>
          <p className="font-semibold">{title}</p>
          {open === "document" ? (
            <p className="mt-2">
              In BarnVista today, this icon opens the document file in a new browser tab. No file is attached in the prototype.
            </p>
          ) : (
            <p className="mt-2">
              In BarnVista today, this icon opens the video on an outside video site in a new browser tab. BarnVista does not play the
              video and does not record whether it was watched.
            </p>
          )}
        </TodayPopup>
      )}
    </span>
  );
};

/** The results table shown after Submit Test and behind "View Results". */
export const ResultsTable = ({ training, answers }: { training: Training; answers: Record<string, string[]> }) => {
  const questions = training.endTest?.questions ?? [];
  const text = (q: (typeof questions)[number], ids: string[]) =>
    q.choices.filter((c) => ids.includes(c.id)).map((c) => c.text.en).join(", ");
  return (
    <table className="w-full min-w-[640px] border-collapse text-sm">
      <thead>
        <tr>
          <th className={todayTh}>#</th>
          <th className={todayTh}>Question</th>
          <th className={todayTh}>Your Answer</th>
          <th className={todayTh}>Correct Answer</th>
          <th className={todayTh}>Result</th>
        </tr>
      </thead>
      <tbody>
        {questions.map((q, i) => {
          const mine = answers[q.id] ?? [];
          const ok = isCorrectAnswer(q, mine);
          return (
            <tr key={q.id}>
              <td className={todayTd}>{i + 1}</td>
              <td className={todayTd}>{q.prompt.en}</td>
              <td className={todayTd}>{text(q, mine)}</td>
              <td className={todayTd}>{text(q, q.correctChoiceIds)}</td>
              <td className={cn(todayTd, "font-semibold", ok ? "text-success" : "text-destructive")}>{ok ? "Correct" : "Incorrect"}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
};

/** The Testing History pop-up: the test's details, then one line per attempt with View Results. */
export const TestingHistoryPopup = ({
  state,
  person,
  training,
  assignment,
  onClose,
}: {
  state: DemoState;
  person: Person;
  training: Training;
  assignment: Assignment | undefined;
  onClose: () => void;
}) => {
  const [viewing, setViewing] = useState<Attempt | null>(null);
  const attempts = assignment?.attempts ?? [];
  const average = averageScore(state, training.id);

  return (
    <TodayPopup title="Testing History" onClose={onClose} wide>
      <table className="mb-4 border-collapse text-sm">
        <tbody>
          <tr>
            <th className="pr-4 text-left font-semibold">Publish Date</th>
            <td>{training.publishedAt ? formatDateToday(training.publishedAt) : ""}</td>
          </tr>
          <tr>
            <th className="pr-4 text-left align-top font-semibold">Description</th>
            <td>{training.description.en}</td>
          </tr>
          <tr>
            <th className="pr-4 text-left font-semibold">Passing Score</th>
            <td>{training.endTest?.passingPercent ?? ""}</td>
          </tr>
          <tr>
            <th className="pr-4 text-left font-semibold">Average Score</th>
            <td>{average ?? ""}</td>
          </tr>
        </tbody>
      </table>

      <table className="w-full min-w-[480px] border-collapse text-sm">
        <thead>
          <tr>
            <th className={todayTh}>Date</th>
            <th className={todayTh}>Score</th>
            <th className={todayTh}>Taken By</th>
            <th className={todayTh}>View Results</th>
          </tr>
        </thead>
        <tbody>
          {attempts.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={4}>There is no testing history.</td>
            </tr>
          )}
          {[...attempts].reverse().map((attempt) => (
            <tr key={attempt.date}>
              <td className={todayTd}>{formatDateToday(attempt.date)}</td>
              <td className={todayTd}>{attempt.score}</td>
              <td className={todayTd}>{fullName(person)}</td>
              <td className={todayTd}>
                <button type="button" className={todayLink} onClick={() => setViewing(viewing === attempt ? null : attempt)}>
                  View Results
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {viewing && (
        <div className="mt-4">
          <p className="mb-2 font-semibold">
            Results for {formatDateToday(viewing.date)}: score {viewing.score}
          </p>
          <ResultsTable training={training} answers={attemptAnswers(training, viewing)} />
        </div>
      )}
    </TodayPopup>
  );
};
