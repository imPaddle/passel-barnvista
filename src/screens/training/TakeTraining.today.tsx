import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { GraduationCap } from "lucide-react";
import {
  addAttempt,
  currentAssignment,
  todayTitle,
  trainingById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  withAssignment,
  type Attempt,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayLink, todayTd, todayTh } from "@/today/TodayUi";
import { ResultsTable, TestingHistoryPopup } from "./TodayParts";

/**
 * Take a training, Today (spec 4.1): the Take Test page. Every question on one
 * page, Submit Test, then the score line and the results table; Testing
 * History opens as a pop-up (`?step=history`). The test is a separate thing
 * from the document and its video: nothing here checks that either was opened.
 */
export const TakeTrainingToday = () => {
  const { id = "" } = useParams();
  return <TakeTest key={id} trainingId={id} />;
};

const TakeTest = ({ trainingId }: { trainingId: string }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [answers, setAnswers] = useState<Record<string, string[]>>({});
  const [failedSubmit, setFailedSubmit] = useState(false);
  const [submitted, setSubmitted] = useState<Attempt | null>(null);

  const training = trainingById(state, trainingId);
  const assignment = currentAssignment(state, person.id, trainingId);
  const historyOpen = params.get("step") === "history";

  const steps = [
    { label: "Protocol / Training (Mark As Read)", to: to("/training?step=protocol") },
    { label: "Take Test", to: to(`/training/${trainingId}`) },
    { label: "Testing History", to: to(`/training/${trainingId}?step=history`) },
  ];
  const strip = (
    <TodayStepStrip
      steps={steps}
      current={historyOpen ? 2 : 1}
      note="Today the document, its video and the test are separate: the video opens on another site, and the test does not know whether it was watched."
    />
  );
  const returnLinks = (
    <div className="mt-4 flex flex-wrap gap-2">
      <Link to={to("/training?step=testing")} className={todayButton}>Return To Testing List</Link>
      <Link to={to("/training")} className={todayButton}>Return To Activity Alerts List</Link>
    </div>
  );

  if (!training || !training.endTest || !assignment) {
    return (
      <div className="min-w-[900px]">
        {strip}
        <TodayCard title={training ? todayTitle(training) : "Training / Testing"} icon={<GraduationCap className="h-5 w-5" aria-hidden />}>
          <p className="text-sm">
            {!training ? "This test could not be found."
            : !training.endTest ? "There is no test for this Protocol/Training."
            : "This test is not assigned to you."}
          </p>
          {returnLinks}
        </TodayCard>
      </div>
    );
  }

  const test = training.endTest;
  const missing = test.questions.filter((q) => (answers[q.id] ?? []).length === 0).map((q) => q.id);

  const submit = () => {
    if (missing.length) {
      setFailedSubmit(true);
      return;
    }
    const next = addAttempt(assignment, training, answers);
    updateDomain((s) => withAssignment(s, assignment.id, () => next));
    setSubmitted(next.attempts[next.attempts.length - 1]);
    window.scrollTo(0, 0);
  };

  const history = historyOpen && (
    <TestingHistoryPopup state={state} person={person} training={training} assignment={assignment} onClose={() => navigate(to(`/training/${trainingId}`))} />
  );

  // ---- After Submit Test: the score line and the results table ----
  if (submitted) {
    return (
      <div className="min-w-[900px]">
        {strip}
        <TodayCard title={todayTitle(training)} icon={<GraduationCap className="h-5 w-5" aria-hidden />}>
          <p className="text-sm">Thank you for taking the test.</p>
          <p className="mt-1 text-sm">
            Your score is: <strong>{submitted.score}</strong>
          </p>
          <p className="mb-4 mt-1 text-sm">
            The passing score is: <strong>{test.passingPercent}</strong>
          </p>
          <ResultsTable training={training} answers={answers} />
          {returnLinks}
        </TodayCard>
        {history}
      </div>
    );
  }

  // ---- Already passed: nothing left to take ----
  if (assignment.progress === "completed") {
    return (
      <div className="min-w-[900px]">
        {strip}
        <TodayCard title={todayTitle(training)} icon={<GraduationCap className="h-5 w-5" aria-hidden />}>
          <p className="text-sm">You have completed this test.</p>
          <p className="mt-2 text-sm">
            <Link to={to(`/training/${trainingId}?step=history`)} className={todayLink}>Test History</Link>
          </p>
          {returnLinks}
        </TodayCard>
        {history}
      </div>
    );
  }

  return (
    <div className="min-w-[900px]">
      {strip}
      <TodayCard title={todayTitle(training)} icon={<GraduationCap className="h-5 w-5" aria-hidden />}>
        {/* The line the live Take Test page carries under its title: who the test is aimed at. */}
        <p className="mb-2 text-xs text-muted-foreground">
          Role {person.userRole} &nbsp; AF {person.activityFunction} &nbsp; Site Types: All
        </p>
        <p className="mb-3 text-sm">{training.description.en}</p>

        {failedSubmit && missing.length > 0 && (
          <div role="alert" className="mb-3 rounded border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
            <p className="font-semibold">Submittal failed</p>
            <ul className="mt-1 list-disc pl-5">
              {test.questions.map((q, i) => (missing.includes(q.id) ? <li key={q.id}>Please answer this question (#{i + 1})</li> : null))}
            </ul>
          </div>
        )}

        <table className="w-full min-w-[640px] border-collapse text-sm">
          <thead>
            <tr>
              <th className={cn(todayTh, "w-12")}>#</th>
              <th className={todayTh}>Question</th>
            </tr>
          </thead>
          <tbody>
            {test.questions.map((q, i) => (
              <TestQuestionRow
                key={q.id}
                number={i + 1}
                question={q}
                value={answers[q.id] ?? []}
                onChange={(ids) => setAnswers((prev) => ({ ...prev, [q.id]: ids }))}
                flagged={failedSubmit && missing.includes(q.id)}
              />
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={todayButtonPrimary} onClick={submit}>Submit Test</button>
          <Link to={to("/training?step=testing")} className={todayButton}>Return To Testing List</Link>
        </div>
      </TodayCard>
      {history}
    </div>
  );
};

type TestQuestion = NonNullable<Training["endTest"]>["questions"][number];

/** One row of the test: the question, then radio buttons or checkboxes (today's "Radio" and "Checkboxes" answer types). */
const TestQuestionRow = ({
  number,
  question,
  value,
  onChange,
  flagged,
}: {
  number: number;
  question: TestQuestion;
  value: string[];
  onChange: (choiceIds: string[]) => void;
  flagged: boolean;
}) => {
  const multi = question.type === "multiSelect";
  return (
    <tr>
      <td className={todayTd}>{number}</td>
      <td className={todayTd}>
        <fieldset>
          <legend className="mb-1.5 font-semibold">
            {question.prompt.en}
            {flagged && (
              <span className="ml-2 font-semibold text-destructive">
                <span aria-hidden>! </span>Please answer this question
              </span>
            )}
          </legend>
          {question.choices.map((choice) => (
            <label key={choice.id} className="flex items-center gap-2 py-0.5">
              <input
                type={multi ? "checkbox" : "radio"}
                name={question.id}
                checked={value.includes(choice.id)}
                onChange={() =>
                  onChange(multi ? (value.includes(choice.id) ? value.filter((v) => v !== choice.id) : [...value, choice.id]) : [choice.id])
                }
                className="h-4 w-4 accent-primary"
              />
              {choice.text.en}
            </label>
          ))}
        </fieldset>
      </td>
    </tr>
  );
};
