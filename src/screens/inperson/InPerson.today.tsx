import { Bell, PenSquare } from "lucide-react";
import {
  assignmentsFor,
  fullName,
  readRequirements,
  setReadVerified,
  todayTitle,
  trainerApprovals,
  updateDomain,
  useCurrentPerson,
  useDomain,
} from "@/domain";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { MarkAsReadControls } from "@/screens/training/TodayParts";
import { TodayCard, todayButton, todayTable, todayTd, todayTh } from "@/today/TodayUi";

/**
 * In-person training, Today (spec 4.3). The current application has no
 * attendance screen. The nearest thing is "Mark As Read" with a Trainer:
 *
 *   - each attendee signs in, finds the item on Protocol / Training, picks the
 *     Trainer and presses Mark As Read (top panel: the viewer's own items);
 *   - the Trainer then finds one Approve / Deny row per attendee in their own
 *     Activity Alerts (bottom panel).
 *
 * Both panels work on the shared records. The columns are those of the two
 * existing pages (built in Chat B); the "Trainer Approval" alert's wording
 * lives in the database and is the prototype's stand-in.
 */
export const InPersonToday = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const toRead = assignmentsFor(state, person.id)
    .filter((a) => !a.readAt)
    .map((assignment) => ({ assignment, training: state.trainings.find((t) => t.id === assignment.trainingId) }))
    .filter((r) => r.training && r.training.status === "published" && readRequirements(r.training).trainer);
  const approvals = trainerApprovals(state, person.id);

  return (
    <div className="min-w-[900px] space-y-4">
      <p className="rounded border border-dashed border-primary/60 bg-primary/5 px-3 py-2 text-sm" data-testid="today-inperson-note">
        <span className="font-semibold">Today there is no attendance screen.</span> For a session with a trainer, every attendee signs in and marks the item as read, naming the Trainer; the
        Trainer then approves each one, one row per person. A session for twelve people is twelve sign-ins and twelve approvals.
      </p>

      <TodayCard title="Protocol / Training" icon={<PenSquare className="h-5 w-5" aria-hidden />}>
        <p className="mb-2 text-sm text-muted-foreground">What each attendee does, signed in as themselves. Shown here: {fullName(person)}'s own items that ask for a Trainer.</p>
        <table className={todayTable} data-testid="today-inperson-read">
          <thead>
            <tr>
              {["Title", "Read", "Sub Category", "Assignment Date", "Description", "Action"].map((h) => (
                <th key={h} className={todayTh}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {toRead.length === 0 && <tr><td colSpan={6} className={todayTd}>There are no Protocol/Training items waiting for a Trainer.</td></tr>}
            {toRead.map(({ assignment, training }) => (
              <tr key={assignment.id} className="hover:bg-muted">
                <td className={todayTd}>{todayTitle(training!)}</td>
                <td className={todayTd}><MarkAsReadControls state={state} person={person} training={training!} assignment={assignment} /></td>
                <td className={todayTd}>{training!.subCategory}</td>
                <td className={todayTd}>{formatDateToday(assignment.assignedAt)}</td>
                <td className={todayTd}>{training!.description.en}</td>
                <td className={todayTd} />
              </tr>
            ))}
          </tbody>
        </table>
      </TodayCard>

      <TodayCard title="Activity Alerts" icon={<Bell className="h-5 w-5" aria-hidden />}>
        <p className="mb-2 text-sm text-muted-foreground">
          What the Trainer does afterwards. Shown here: the reads that named {fullName(person)} as Trainer and still wait for an answer.{" "}
          <span data-testid="today-approval-count">{approvals.length} waiting.</span>
        </p>
        <table className={todayTable} data-testid="today-inperson-approvals">
          <thead>
            <tr>
              {["Action", "Alert Type", "Alert", "Alert Date", "Past Due Date"].map((h) => (
                <th key={h} className={todayTh}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {approvals.length === 0 && <tr><td colSpan={5} className={todayTd}>There are no trainer approvals waiting.</td></tr>}
            {approvals.map(({ assignment, training, person: attendee }) => (
              <tr key={assignment.id} className="hover:bg-muted" data-testid="today-approval-row">
                <td className={cn(todayTd, "whitespace-nowrap")}>
                  <span className="flex gap-2">
                    <button type="button" className={todayButton} onClick={() => updateDomain((s) => setReadVerified(s, assignment.id, true))} data-testid="today-approve">Approve</button>
                    <button type="button" className={todayButton} onClick={() => updateDomain((s) => setReadVerified(s, assignment.id, false))} data-testid="today-deny">Deny</button>
                  </span>
                </td>
                <td className={cn(todayTd, "whitespace-nowrap")}>Trainer Approval</td>
                <td className={todayTd}>{fullName(attendee)} marked "{todayTitle(training)}" as read and named you as Trainer.</td>
                <td className={todayTd}>{assignment.readAt ? formatDateToday(assignment.readAt) : ""}</td>
                <td className={todayTd} />
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-3 text-xs text-muted-foreground">
          The "Trainer Approval" alert type is named in the code; its wording lives in the database and is the prototype's stand-in. What a Deny does to the read today is still to be confirmed:
          the prototype only records the answer.
        </p>
      </TodayCard>
    </div>
  );
};
