import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Bell, Mail } from "lucide-react";
import { acknowledgeAlert, fullName, updateDomain, useCurrentPerson, useDomain } from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayInput, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";
import { sampleFor, todayAlertText, todayMessage } from "./messages";

type Step = "list" | "woEmail" | "mondayEmail";

/**
 * Alerts, Today (spec 4.4, D12): what a person is told today, in three steps.
 *
 *   1. Alerts                          the work order alerts list, with Acknowledge
 *   2. Work order email                the long block that ends in "log in"
 *   3. Monday Activity Alerts email    one generic line, whatever is due
 *
 * The two emails are drawn from the discovery review's description of them
 * (what each carries and how it ends); the wording is the prototype's, not a
 * copy. Email is the only channel today: no text, no push.
 */
export const AlertsToday = () => {
  const [params] = useSearchParams();
  const to = useScreenTo();
  const requested = params.get("step");
  const step: Step = requested === "woEmail" || requested === "mondayEmail" ? requested : "list";
  const steps = [
    { label: "Alerts", to: to("/alerts") },
    { label: "Work order email", to: to("/alerts?step=woEmail") },
    { label: "Monday Activity Alerts email", to: to("/alerts?step=mondayEmail") },
  ];
  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={steps}
        current={step === "list" ? 0 : step === "woEmail" ? 1 : 2}
        note="Today's alerts are a list to acknowledge and two kinds of email. Email is the only channel: no text messages, no push notifications."
      />
      {step === "list" ? <AlertList /> : step === "woEmail" ? <WorkOrderEmail /> : <MondayEmail />}
    </div>
  );
};

const AlertList = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const [show, setShow] = useState("Unacknowledged");
  const mine = state.alerts
    .filter((a) => a.recipientId === person.id && a.kind.startsWith("workOrder"))
    .filter((a) => show === "All" || !a.acknowledgedAt)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <TodayCard title="Alerts" icon={<Bell className="h-5 w-5" aria-hidden />}>
      <label className="mb-3 flex items-center gap-2 text-sm">
        Show:
        <select value={show} onChange={(e) => setShow(e.target.value)} className={todayInput}>
          <option>Unacknowledged</option>
          <option>All</option>
        </select>
        <span className="ml-auto text-muted-foreground" data-testid="today-alert-count">{mine.length} alerts</span>
      </label>
      <table className={todayTable} data-testid="today-alerts-table">
        <thead>
          <tr>
            <th className={todayTh}>Alert Type</th>
            <th className={todayTh}>Alert</th>
            <th className={todayTh}>Alert Date</th>
            <th className={todayTh}>Acknowledged Date</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {mine.length === 0 && <tr><td colSpan={5} className={todayTd}>There are no alerts.</td></tr>}
          {mine.map((a) => {
            const { type, text } = todayAlertText(state, a);
            return (
              <tr key={a.id} className="hover:bg-muted">
                <td className={cn(todayTd, "whitespace-nowrap")}>{type}</td>
                <td className={todayTd}>
                  <Link to={to("/work-orders")} className={todayLink}>{text}</Link>
                </td>
                <td className={todayTd}>{formatDateToday(a.createdAt)}</td>
                <td className={todayTd}>{a.acknowledgedAt ? formatDateToday(a.acknowledgedAt) : ""}</td>
                <td className={todayTd}>
                  {!a.acknowledgedAt && (
                    <button type="button" className={todayButton} onClick={() => updateDomain((s) => acknowledgeAlert(s, a.id))} data-testid="today-ack">Acknowledge</button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        The Alert Type names and the alert text live in the database and are the prototype's stand-ins. Training, test and document alerts are on the separate Activity Alerts page.
      </p>
    </TodayCard>
  );
};

/** A plain mail window in today's style. */
const MailWindow = ({ to, subject, children }: { to: string; subject: string; children: React.ReactNode }) => (
  <div className="max-w-3xl rounded border border-border bg-card" data-testid="today-mail">
    <div className="border-b border-border bg-muted px-3 py-2 text-sm">
      <p><span className="font-semibold">From:</span> BarnVista</p>
      <p><span className="font-semibold">To:</span> {to}</p>
      <p data-part="subject"><span className="font-semibold">Subject:</span> {subject}</p>
    </div>
    <div className="space-y-2 p-3 text-sm" data-part="body">{children}</div>
  </div>
);

const WorkOrderEmail = () => {
  const state = useDomain();
  const sample = sampleFor(state, "workOrderNew");
  const mail = todayMessage(state, sample);
  return (
    <TodayCard title="Work order email" icon={<Mail className="h-5 w-5" aria-hidden />}>
      <MailWindow to={sample.recipient ? fullName(sample.recipient) : ""} subject={mail.subject ?? ""}>
        <table className="border-collapse">
          <tbody>
            {mail.rows?.map(([label, value]) => (
              <tr key={label}>
                <td className="pr-3 align-top font-semibold">{label}:</td>
                <td>{value}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="font-semibold">Status History:</p>
        {mail.history?.map((h) => <p key={h} className="pl-3">{h}</p>)}
        {mail.closing?.map((c) => <p key={c}>{c}</p>)}
      </MailWindow>
      <p className="mt-3 max-w-3xl text-sm">
        The work order email already carries the number, the site, the description and the people. It arrives as one long block, it is email only, and it ends by asking the reader to log in.
      </p>
    </TodayCard>
  );
};

const MondayEmail = () => {
  const state = useDomain();
  const sample = sampleFor(state, "trainingDue");
  const mail = todayMessage(state, sample);
  return (
    <TodayCard title="Monday Activity Alerts email" icon={<Mail className="h-5 w-5" aria-hidden />}>
      <MailWindow to={sample.recipient ? fullName(sample.recipient) : ""} subject={mail.subject ?? ""}>
        {mail.closing?.map((c) => <p key={c}>{c}</p>)}
      </MailWindow>
      <p className="mt-3 max-w-3xl text-sm">
        Sent on Mondays only. The message is the same whatever is due: it does not name the training or the document, the due date, or whether anything is past due.
      </p>
    </TodayCard>
  );
};
