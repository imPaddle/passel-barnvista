import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CalendarClock, ListChecks } from "lucide-react";
import { ACTIVITY_FUNCTIONS, TODAY_DATE_TYPES, publishedTrainings, todaySchedules, todayTitle, useDomain, type TodaySchedule } from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLabel, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

type Step = "schedules" | "targets";
const DAY = 86_400_000;

/**
 * Schedule, Today (spec 4.3, D12): where "when is it due" lives in the current
 * application, in two steps.
 *
 *   1. Testing and Protocol/Training Schedules   one schedule per Activity
 *      Function and Date Type, each with its own list of items
 *   2. Edit Target Dates                         per test, on Testing Admin
 *
 * Labels and their order on step 1 are from a read-only reading of the current
 * page's markup (labels only; no code is copied). Step 2 is rebuilt from the
 * discovery review's description of the panel. The schedule records are worked
 * out from the demo data: this is how today's application would have to hold
 * the same rules. Forms validate as today and store nothing.
 */
export const ScheduleToday = () => {
  const [params] = useSearchParams();
  const to = useScreenTo();
  const state = useDomain();
  const step: Step = params.get("step") === "targets" ? "targets" : "schedules";
  const count = todaySchedules(state).length;
  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={[
          { label: "Schedules", to: to("/schedule") },
          { label: "Edit Target Dates", to: to("/schedule?step=targets") },
        ]}
        current={step === "schedules" ? 0 : 1}
        note={
          <span data-testid="today-schedule-note">
            Today the 90-day rule and every renewal cycle are separate schedules, one per Activity Function: <strong>{count} schedules</strong> to keep in step by hand for these
            trainings, plus a target date on each test. Nothing spreads due dates across the year.
          </span>
        }
      />
      {step === "schedules" ? <Schedules /> : <TargetDates />}
    </div>
  );
};

/** The Date Type Filter lists the same five in alphabetical order, as the current page does. */
const FILTER_DATE_TYPES = [...TODAY_DATE_TYPES].sort();

const Schedules = () => {
  const state = useDomain();
  const to = useScreenTo();
  const [params] = useSearchParams();
  const [pending, setPending] = useState("");
  const [filter, setFilter] = useState("");
  const schedules = todaySchedules(state);
  const open = params.get("schedule");
  const editing = open === "new" ? null : schedules.find((s) => String(s.id) === open);

  if (open && (open === "new" || editing)) return <ScheduleForm schedule={editing ?? null} />;

  const rows = schedules.filter((s) => !filter || s.dateType === filter);
  return (
    <TodayCard title="Testing and Protocol/Training Schedules" icon={<CalendarClock className="h-5 w-5" aria-hidden />}>
      <p className="mb-3">
        <Link to={to("/schedule?schedule=new")} className={todayButtonPrimary} data-testid="today-add-schedule">Add Schedule</Link>
      </p>
      <fieldset className="mb-3 rounded border border-border p-3">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Date Type Filter</span>
            <select value={pending} onChange={(e) => setPending(e.target.value)} className={todayInput} data-testid="today-datetype-filter">
              <option value="">--All--</option>
              {FILTER_DATE_TYPES.map((d) => (
                <option key={d}>{d}</option>
              ))}
            </select>
          </label>
          <button type="button" className={todayButton} onClick={() => setFilter(pending)}>Filter</button>
          <button type="button" className={todayButton} onClick={() => { setPending(""); setFilter(""); }}>Clear</button>
        </div>
      </fieldset>
      <table className={todayTable} data-testid="today-schedules-table">
        <thead>
          <tr>
            <th className={todayTh}>Schedule ID</th>
            <th className={todayTh}>Schedule Name</th>
            <th className={todayTh}>Date Type</th>
            <th className={todayTh}># of Days</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={5} className={todayTd}>There were no Schedules found.</td></tr>}
          {rows.map((s) => (
            <tr key={s.id} className="hover:bg-muted" data-testid="today-schedule-row">
              <td className={todayTd}>{s.id}</td>
              <td className={todayTd}>{s.name}</td>
              <td className={todayTd}>{s.dateType}</td>
              <td className={todayTd}>{s.days}</td>
              <td className={todayTd}><Link to={to(`/schedule?schedule=${s.id}`)} className={todayLink}>Edit</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        Schedule names and IDs are the prototype's stand-ins, worked out from the demo data. The Date Type values are shown exactly as the current page shows them.
      </p>
    </TodayCard>
  );
};

const ScheduleForm = ({ schedule }: { schedule: TodaySchedule | null }) => {
  const state = useDomain();
  const to = useScreenTo();
  const trainings = publishedTrainings(state);
  const tests = trainings.filter((t) => t.endTest);
  const [name, setName] = useState(schedule?.name ?? "");
  const [dateType, setDateType] = useState<string>(schedule?.dateType ?? "");
  const [af, setAf] = useState(schedule?.activityFunction ?? "");
  const [days, setDays] = useState(schedule ? String(schedule.days) : "");
  const [pastDue, setPastDue] = useState(schedule ? String(schedule.daysPastDue) : "");
  const [target, setTarget] = useState("");
  const [message, setMessage] = useState<{ failed: boolean; lines: string[] } | null>(null);

  const save = () => {
    const missing = [
      !name.trim() && "Schedule Name required",
      !dateType && "Date Type required",
      !af && "Activity Function required",
      days.trim() !== "" && !/^\d+$/.test(days.trim()) && "Invalid # of Days",
      pastDue.trim() !== "" && !/^\d+$/.test(pastDue.trim()) && "Invalid Days Past Due",
    ].filter(Boolean) as string[];
    setMessage(missing.length ? { failed: true, lines: missing } : { failed: false, lines: ["Nothing is stored in the prototype. In BarnVista today this saves the schedule; its alerts are then created by the nightly job, or by hand on Trigger Day 1 Alerts."] });
  };

  const inSchedule = schedule?.trainings ?? [];
  const testsIn = inSchedule.filter((t) => t.endTest);

  return (
    <TodayCard title="Testing and Protocol/Training Schedules" icon={<CalendarClock className="h-5 w-5" aria-hidden />}>
      <p className="mb-3"><Link to={to("/schedule")} className={todayLink}>Return To Schedule List</Link></p>
      {message && (
        <div role="alert" className={cn("mb-3 rounded border p-2 text-sm", message.failed ? "border-destructive text-destructive" : "border-border text-foreground")} data-testid="today-schedule-message">
          {message.failed && <p className="font-semibold">Submittal failed</p>}
          <ul className={message.failed ? "list-disc pl-5" : ""}>{message.lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
      <p className="mb-2 text-xs text-muted-foreground">Required Items *</p>
      <div className="grid max-w-3xl grid-cols-[14rem_1fr] items-center gap-x-3 gap-y-2" data-testid="today-schedule-form">
        <label className={todayLabel} htmlFor="sch-name">Schedule Name *</label>
        <input id="sch-name" value={name} onChange={(e) => setName(e.target.value)} className={cn(todayInput, "w-80")} />
        <label className={todayLabel} htmlFor="sch-type">Date Type *</label>
        <select id="sch-type" value={dateType} onChange={(e) => setDateType(e.target.value)} className={cn(todayInput, "w-80")}>
          <option value="">--Please Select--</option>
          {TODAY_DATE_TYPES.map((d) => (
            <option key={d}>{d}</option>
          ))}
        </select>
        <label className={todayLabel} htmlFor="sch-af">Activity Function *</label>
        <select id="sch-af" value={af} onChange={(e) => setAf(e.target.value)} className={cn(todayInput, "w-80")}>
          <option value="">--Please Select--</option>
          {ACTIVITY_FUNCTIONS.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <label className={todayLabel} htmlFor="sch-days"># of Days</label>
        <input id="sch-days" value={days} onChange={(e) => setDays(e.target.value)} className={cn(todayInput, "w-24")} />
        <label className={todayLabel} htmlFor="sch-past">Days Past Due</label>
        <input id="sch-past" value={pastDue} onChange={(e) => setPastDue(e.target.value)} className={cn(todayInput, "w-24")} />
        <label className={todayLabel} htmlFor="sch-target">Target Date</label>
        <input id="sch-target" value={target} onChange={(e) => setTarget(e.target.value)} placeholder="M/D/YYYY" className={cn(todayInput, "w-32")} />
      </div>
      <p className="mt-3 flex gap-2">
        <button type="button" className={todayButtonPrimary} onClick={save} data-testid="today-schedule-save">Save</button>
        <button type="button" className={todayButton} onClick={() => setMessage({ failed: false, lines: ["Nothing is deleted in the prototype."] })}>Delete</button>
        <Link to={to("/not-in-prototype?item=Print%20Schedule")} className={todayButton}>Print</Link>
      </p>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div>
          <p className={todayLabel}>Protocol/Training</p>
          <p className="text-xs text-muted-foreground">Select all that apply</p>
          <select multiple size={6} className={cn(todayInput, "mt-1 h-auto w-full")} aria-label="Protocol/Training">
            {trainings.map((t) => (
              <option key={t.id}>{todayTitle(t)}</option>
            ))}
          </select>
          <p className="mt-2"><button type="button" className={todayButton} onClick={() => setMessage({ failed: false, lines: ["Nothing is stored in the prototype."] })}>Add Protocol/Training to Schedule</button></p>
        </div>
        <div>
          <p className={todayLabel}>Tests</p>
          <p className="text-xs text-muted-foreground">Select all that apply</p>
          <select multiple size={6} className={cn(todayInput, "mt-1 h-auto w-full")} aria-label="Tests">
            {tests.map((t) => (
              <option key={t.id}>{todayTitle(t)}</option>
            ))}
          </select>
          <p className="mt-2"><button type="button" className={todayButton} onClick={() => setMessage({ failed: false, lines: ["Nothing is stored in the prototype."] })}>Add Test to Schedule</button></p>
        </div>
      </div>

      <p className={cn(todayLabel, "mt-5")}>Protocol/Training in this Schedule:</p>
      <ItemTable idHeader="P/T ID" nameHeader="Protocol/Training" rows={inSchedule.map((t, i) => ({ id: 2000 + state.trainings.indexOf(t), name: todayTitle(t), sort: i + 1 }))} testId="today-schedule-pt" />
      <p className="mt-2"><button type="button" className={todayButton} onClick={() => setMessage({ failed: false, lines: ["Nothing is stored in the prototype."] })}>Update Protocol/Training Sort Order</button></p>

      <p className={cn(todayLabel, "mt-5")}>Tests in this Schedule:</p>
      <ItemTable idHeader="Test ID" nameHeader="Test" rows={testsIn.map((t, i) => ({ id: 3000 + state.trainings.indexOf(t), name: todayTitle(t), sort: i + 1 }))} testId="today-schedule-tests" />
      <p className="mt-2"><button type="button" className={todayButton} onClick={() => setMessage({ failed: false, lines: ["Nothing is stored in the prototype."] })}>Update Test Sort Order</button></p>
    </TodayCard>
  );
};

const ItemTable = ({ idHeader, nameHeader, rows, testId }: { idHeader: string; nameHeader: string; rows: { id: number; name: string; sort: number }[]; testId: string }) => (
  <table className={cn(todayTable, "mt-1 min-w-[560px] max-w-3xl")} data-testid={testId}>
    <thead>
      <tr>
        <th className={todayTh}>{idHeader}</th>
        <th className={todayTh}>{nameHeader}</th>
        <th className={todayTh}>Sort Order</th>
        <th className={todayTh}>Action</th>
      </tr>
    </thead>
    <tbody>
      {rows.length === 0 && <tr><td colSpan={4} className={todayTd}>None.</td></tr>}
      {rows.map((r) => (
        <tr key={r.id}>
          <td className={todayTd}>{r.id}</td>
          <td className={todayTd}>{r.name}</td>
          <td className={todayTd}><input defaultValue={r.sort} aria-label={`Sort Order for ${r.name}`} className={cn(todayInput, "w-14")} /></td>
          <td className={todayTd}><span className={todayLink}>Remove</span></td>
        </tr>
      ))}
    </tbody>
  </table>
);

/**
 * Edit Target Dates: a panel of Testing Admin. A test's due date is a calendar
 * date (a single date, every N days, or a day of the month), the same for
 * everyone, whenever each person last passed it.
 */
const TargetDates = () => {
  const state = useDomain();
  const to = useScreenTo();
  const tests = publishedTrainings(state).filter((t) => t.endTest);
  const [testId, setTestId] = useState(tests[0]?.id ?? "");
  const [mode, setMode] = useState("recurring");
  const [note, setNote] = useState(false);
  const test = tests.find((t) => t.id === testId);
  const start = test?.publishedAt ? new Date(test.publishedAt).getTime() : Date.now();
  // The next three dates on the test's own cycle, counted from when it was published.
  const cycle = (test?.expirationDays ?? 365) * DAY;
  const firstAhead = Math.max(1, Math.ceil((Date.now() - start) / cycle));
  const dates = [0, 1, 2].map((i) => start + (firstAhead + i) * cycle);

  return (
    <TodayCard title="Testing Admin" icon={<ListChecks className="h-5 w-5" aria-hidden />}>
      <p className="mb-3"><Link to={to("/training/new?step=testing")} className={todayLink}>Return To Test List</Link></p>
      <p className="mb-3 text-base font-semibold">Edit Target Dates</p>
      <div className="grid max-w-3xl grid-cols-[14rem_1fr] items-center gap-x-3 gap-y-2">
        <label className={todayLabel} htmlFor="td-test">Test</label>
        <select id="td-test" value={testId} onChange={(e) => setTestId(e.target.value)} className={cn(todayInput, "w-96")} data-testid="today-target-test">
          {tests.map((t) => (
            <option key={t.id} value={t.id}>{todayTitle(t)}</option>
          ))}
        </select>
        <span className={todayLabel}>Target Date</span>
        <div className="flex flex-col gap-1.5 text-sm" role="radiogroup" aria-label="Target Date">
          <label className="flex items-center gap-2">
            <input type="radio" name="td-mode" checked={mode === "single"} onChange={() => setMode("single")} /> Single Date
            <input placeholder="M/D/YYYY" aria-label="Single Date" className={cn(todayInput, "w-32")} disabled={mode !== "single"} />
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="td-mode" checked={mode === "recurring"} onChange={() => setMode("recurring")} /> Recurring Every
            <input key={testId} defaultValue={test?.expirationDays ?? ""} aria-label="Recurring Every N Days" className={cn(todayInput, "w-20")} disabled={mode !== "recurring"} /> Days
          </label>
          <label className="flex items-center gap-2">
            <input type="radio" name="td-mode" checked={mode === "day"} onChange={() => setMode("day")} /> Day of Month
            <input placeholder="1-31" aria-label="Day of Month" className={cn(todayInput, "w-20")} disabled={mode !== "day"} />
          </label>
        </div>
      </div>
      <p className="mt-3">
        <button type="button" className={todayButtonPrimary} onClick={() => setNote(true)} data-testid="today-target-save">Save</button>
      </p>
      {note && <p role="status" className="mt-2 rounded border border-border p-2 text-sm">Nothing is stored in the prototype. In BarnVista today this sets one calendar date for everyone assigned the test.</p>}

      <p className={cn(todayLabel, "mt-5")}>Target Dates</p>
      <table className={cn(todayTable, "mt-1 min-w-[420px] max-w-xl")} data-testid="today-target-table">
        <thead>
          <tr>
            <th className={todayTh}>Target Date</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {dates.map((d) => (
            <tr key={d}>
              <td className={todayTd}>{formatDateToday(d)}</td>
              <td className={todayTd}><span className={todayLink}>Delete</span></td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        This panel is rebuilt from a description of it (single date, recurring every N days, day of month); its exact labels are still to be checked against the live application. The dates
        shown are worked out from the demo data.
      </p>
    </TodayCard>
  );
};
