import { Fragment, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { CheckSquare } from "lucide-react";
import {
  AUDIT_CATEGORIES,
  AUDIT_FREQUENCIES,
  AUDIT_INT_EXT,
  auditFormById,
  auditHistory,
  completeAudit,
  fullName,
  personById,
  relatedAuditWorkOrders,
  siteById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  useSession,
  DEFAULT_TODAY_SITE_ID,
  type AuditAnswer,
  type AuditAnswers,
  type AuditForm,
  type AuditTarget,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayPopup, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLabel, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

const dateInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Audits, Today (Chat J, D12): the two pages an auditor uses in the current
 * application, for the site chosen in the "Current Site" bar.
 *
 *   1. Audit           the list: Filters, category bands, and the columns seen
 *                      on the recording of the live application (2026-12-11)
 *   2. Complete Audit  Taken Date, one row per question (Question, Answer,
 *                      Notes), Save Audit, Related Open Work Orders
 *
 * Labels and their order were read from the two pages' markup (labels only;
 * no markup, style or code copied). The answer choices of a question live in
 * the database: "In Compliance / Not in Compliance" is the prototype's
 * stand-in. Save Audit works on the shared records, so an audit completed
 * here shows on the Modernized side.
 */
export const AuditsToday = () => {
  const state = useDomain();
  const session = useSession();
  const [params] = useSearchParams();
  const to = useScreenTo();
  const site = siteById(state, session.todaySiteId) ?? siteById(state, DEFAULT_TODAY_SITE_ID) ?? state.sites[0];
  const targets = state.auditTargets.filter((t) => t.siteId === site.id);
  const requested = state.auditTargets.find((t) => t.id === params.get("audit"));
  const completing = params.get("step") === "complete";
  const target = requested ?? targets[0];

  const steps = [
    { label: "Audit", to: to("/audits") },
    { label: "Complete Audit", to: to(`/audits?step=complete${target ? `&audit=${target.id}` : ""}`) },
  ];

  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={steps}
        current={completing ? 1 : 0}
        note="Today audits are listed one site at a time and filled in on a single long page. Where phones are not allowed, the auditor writes on paper and keys the answers in afterwards."
      />
      {completing && target ? <CompleteAudit key={target.id} target={target} /> : <AuditList targets={targets} siteName={site.name} />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 1. Audit (the list)
// ---------------------------------------------------------------------------

const AuditList = ({ targets, siteName }: { targets: AuditTarget[]; siteName: string }) => {
  const state = useDomain();
  const to = useScreenTo();
  const blank = { sub: "", frequency: "", intExt: "", active: "", keyword: "" };
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState(blank);
  const [history, setHistory] = useState<AuditTarget | null>(null);

  const rows = targets
    .flatMap((target) => {
      const form = auditFormById(state, target.formId);
      return form ? [{ target, form, last: auditHistory(state, form.id, target.siteId)[0] }] : [];
    })
    .filter((r) => !filters.sub || r.form.subCategory === filters.sub)
    .filter((r) => !filters.frequency || r.form.frequency === filters.frequency)
    .filter((r) => !filters.intExt || r.form.intExt === filters.intExt)
    .filter((r) => !filters.active || (filters.active === "Active") === r.form.active)
    .filter((r) => !filters.keyword.trim() || `${r.form.title.en} ${r.form.description.en}`.toLowerCase().includes(filters.keyword.trim().toLowerCase()));
  const subs = [...new Set(state.auditForms.map((f) => f.subCategory))].sort();
  const categories = AUDIT_CATEGORIES.filter((c) => rows.some((r) => r.form.category === c));
  const select = (label: string, key: keyof typeof blank, options: readonly string[], width: string) => (
    <label className="flex flex-col gap-1">
      <span className={todayLabel}>{label}</span>
      <select value={draft[key]} onChange={(e) => setDraft({ ...draft, [key]: e.target.value })} className={cn(todayInput, width)}>
        <option value="">-- All --</option>
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  const HEADERS = ["Title", "Audit History", "Frequency", "Sub Category", "Int/Ext", "Last Completion Date", "Next Target Date", "Last Target Date", "Description", "Active", "Action"];

  return (
    <TodayCard title="Audit" icon={<CheckSquare className="h-5 w-5" aria-hidden />}>
      <p className="mb-3">
        <Link to={to(outside("Add New Audit"))} className={todayButtonPrimary}>Add New Audit</Link>
      </p>
      <fieldset className="mb-4 rounded border border-border p-3" data-testid="today-audit-filters">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3">
          {select("Sub-Category Filter", "sub", subs, "w-44")}
          {select("Frequency Filter", "frequency", AUDIT_FREQUENCIES, "w-36")}
          {select("Int/Ext Filter", "intExt", AUDIT_INT_EXT, "w-44")}
          {select("Active Filter", "active", ["Active", "Inactive"], "w-32")}
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Keyword Filter</span>
            <input value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} className={cn(todayInput, "w-44")} />
          </label>
          <button type="button" className={todayButtonPrimary} onClick={() => setFilters(draft)} data-testid="today-audit-filter">Filter</button>
          <button type="button" className={todayButton} onClick={() => { setDraft(blank); setFilters(blank); }}>Clear</button>
        </div>
      </fieldset>

      <table className={cn(todayTable, "min-w-[1280px]")} data-testid="today-audit-table">
        <thead>
          <tr>
            {HEADERS.map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && <tr><td colSpan={HEADERS.length} className={todayTd}>There are no audits for {siteName}.</td></tr>}
          {categories.map((category) => (
            <Fragment key={category}>
              <tr>
                <td colSpan={HEADERS.length} className="bg-primary/10 px-3 py-1.5 text-sm font-semibold text-foreground">{category}</td>
              </tr>
              {rows
                .filter((r) => r.form.category === category)
                .map(({ target, form, last }) => (
                  <tr key={target.id} className="hover:bg-muted" data-testid="today-audit-row">
                    <td className={todayTd}>
                      <Link to={to(`/audits?step=complete&audit=${target.id}`)} className={todayLink}>{form.title.en}</Link>
                    </td>
                    <td className={todayTd}>
                      <button type="button" className={todayLink} onClick={() => setHistory(target)} data-testid="today-audit-history">Audit History</button>
                    </td>
                    <td className={todayTd}>{form.frequency}</td>
                    <td className={todayTd}>{form.subCategory}</td>
                    <td className={todayTd}>{form.intExt}</td>
                    <td className={cn(todayTd, "whitespace-nowrap")}>
                      {last ? (
                        <>
                          {formatDateToday(last.takenDate)}
                          <br />
                          Score: {last.points}/{last.possible}
                        </>
                      ) : ""}
                    </td>
                    <td className={todayTd}>{formatDateToday(target.nextTargetDate)}</td>
                    <td className={todayTd}>{target.lastTargetDate ? formatDateToday(target.lastTargetDate) : ""}</td>
                    <td className={todayTd}>{form.description.en}</td>
                    <td className={todayTd}>{form.active ? "Yes" : "No"}</td>
                    <td className={cn(todayTd, "whitespace-nowrap")}>
                      <Link to={to(`/audits?step=complete&audit=${target.id}`)} className={todayLink} data-testid="today-audit-take">Complete Audit</Link>
                      {" | "}
                      <Link to={to(outside("Favorites"))} className={todayLink}>Favorite</Link>
                    </td>
                  </tr>
                ))}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">Audit names, dates and scores are invented. The category names are the prototype's stand-ins.</p>

      {history && (
        <TodayPopup title="Audit History" onClose={() => setHistory(null)}>
          <table className="w-full border-collapse text-sm" data-testid="today-audit-history-table">
            <thead>
              <tr>
                {["Date", "Score", "Taken By"].map((h) => (
                  <th key={h} className={todayTh}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {auditHistory(state, history.formId, history.siteId).map((r) => {
                const by = personById(state, r.enteredById);
                return (
                  <tr key={r.id}>
                    <td className={todayTd}>{formatDateToday(r.takenDate)}</td>
                    <td className={todayTd}>{r.points}/{r.possible}</td>
                    <td className={todayTd}>{by ? fullName(by) : ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-muted-foreground">The pop-up's layout is the prototype's reading; it was not on the recording.</p>
        </TodayPopup>
      )}
    </TodayCard>
  );
};

// ---------------------------------------------------------------------------
// 2. Complete Audit
// ---------------------------------------------------------------------------

/** Stand-ins for a question's answer choices, which live in the database. */
const CHOICES: { value: AuditAnswer; label: string }[] = [
  { value: "pass", label: "In Compliance" },
  { value: "fail", label: "Not in Compliance" },
];

const CompleteAudit = ({ target }: { target: AuditTarget }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const form = auditFormById(state, target.formId) as AuditForm | undefined;
  const site = siteById(state, target.siteId);
  const today = dateInput(Date.now());
  const [takenDate, setTakenDate] = useState(today);
  const [answers, setAnswers] = useState<AuditAnswers>({});
  const [failed, setFailed] = useState(false);
  const [done, setDone] = useState<{ points: number; possible: number } | null>(null);
  if (!form || !site) return null;
  const related = relatedAuditWorkOrders(state, form.id, site.id);

  const set = (itemId: string, patch: Partial<AuditAnswers[string]>) => setAnswers((a) => ({ ...a, [itemId]: { ...a[itemId], ...patch } as AuditAnswers[string] }));
  const clear = (itemId: string) => setAnswers((a) => Object.fromEntries(Object.entries(a).filter(([id]) => id !== itemId)));
  const missing = form.items.filter((i) => !answers[i.id]?.answer);
  const dateBad = !takenDate || takenDate > today;

  const save = () => {
    if (missing.length || dateBad) {
      setFailed(true);
      return;
    }
    let id = "";
    updateDomain((s) => {
      const out = completeAudit(s, { targetId: target.id, takenDate, answers, fromPaper: false }, person);
      id = out.id;
      return out.state;
    });
    setFailed(false);
    void id;
    const passed = form.items.filter((i) => answers[i.id].answer === "pass").length;
    const evaluated = form.items.filter((i) => answers[i.id].answer !== "notEvaluated").length;
    setDone({ points: passed, possible: evaluated });
  };

  if (done) {
    return (
      <TodayCard title="Complete Audit" icon={<CheckSquare className="h-5 w-5" aria-hidden />}>
        <p className="text-sm" data-testid="today-audit-thanks">Thank you for completing the Audit.</p>
        <p className="mt-1 text-sm">Score: {done.points}/{done.possible}</p>
        <p className="mt-3"><Link to={to("/audits")} className={todayLink}>Return To Audit List</Link></p>
      </TodayCard>
    );
  }

  return (
    <TodayCard title="Complete Audit" icon={<CheckSquare className="h-5 w-5" aria-hidden />}>
      <p className="mb-3"><Link to={to("/audits")} className={todayLink}>Return To Audit List</Link></p>
      <p className="mb-3 text-base font-semibold">{form.title.en} - {site.name}</p>
      {failed && (
        <div role="alert" className="mb-3 rounded border border-destructive p-2 text-sm text-destructive" data-testid="today-audit-message">
          <p className="font-semibold">Submittal failed</p>
          <ul className="list-disc pl-5">
            {dateBad && <li>Invalid Date</li>}
            {missing.length > 0 && <li>Please answer this question ({missing.length})</li>}
          </ul>
        </div>
      )}
      <label className="mb-4 flex items-center gap-3">
        <span className={todayLabel}>Taken Date</span>
        <input type="date" value={takenDate} max={today} onChange={(e) => setTakenDate(e.target.value)} className={cn(todayInput, "w-44")} data-testid="today-audit-taken" />
      </label>

      <table className={todayTable} data-testid="today-audit-questions">
        <thead>
          <tr>
            {["Question", "Answer", "Notes"].map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {form.items.map((item, i) => {
            const a = answers[item.id];
            return (
              <tr key={item.id} className="hover:bg-muted" data-testid="today-audit-question">
                <td className={todayTd}>
                  {i + 1}. {item.text.en}
                  {failed && !a?.answer && <span className="block text-xs text-destructive">Please answer this question</span>}
                </td>
                <td className={cn(todayTd, "whitespace-nowrap")}>
                  {CHOICES.map((c) => (
                    <label key={c.value} className="mr-3 inline-flex items-center gap-1">
                      <input type="radio" name={`q-${item.id}`} checked={a?.answer === c.value} onChange={() => set(item.id, { answer: c.value })} />
                      {c.label}
                    </label>
                  ))}
                  <button type="button" className={cn(todayLink, "mr-3 text-xs")} onClick={() => clear(item.id)}>clear choice</button>
                  <label className="inline-flex items-center gap-1">
                    <input type="checkbox" checked={a?.answer === "notEvaluated"} onChange={(e) => (e.target.checked ? set(item.id, { answer: "notEvaluated" }) : clear(item.id))} />
                    Not Evaluated
                  </label>
                </td>
                <td className={todayTd}>
                  <input value={a?.notes ?? ""} onChange={(e) => set(item.id, { notes: e.target.value })} aria-label={`Notes for question ${i + 1}`} className={cn(todayInput, "w-56")} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3">
        <button type="button" className={todayButtonPrimary} onClick={save} data-testid="today-audit-save">Save Audit</button>
      </p>

      <p className="mb-1 mt-6 text-base font-semibold">Related Open Work Orders</p>
      <table className={todayTable} data-testid="today-audit-related">
        <thead>
          <tr>
            {["Work Order", "Issue", "Status", "Est. Completion Date", "Deadline Date", "Question Referenced"].map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {related.length === 0 && <tr><td colSpan={6} className={todayTd}>There are no related open work orders.</td></tr>}
          {related.map(({ workOrder, itemId }) => (
            <tr key={workOrder.id}>
              <td className={todayTd}><Link to={to("/work-orders")} className={todayLink}>{workOrder.number}</Link></td>
              <td className={todayTd}>{workOrder.issue}</td>
              <td className={todayTd}>{workOrder.status}</td>
              <td className={todayTd}>{workOrder.estimatedCompletionDate ? formatDateToday(workOrder.estimatedCompletionDate) : ""}</td>
              <td className={todayTd}>{formatDateToday(workOrder.deadlineDate)}</td>
              <td className={todayTd}>{form.items.find((x) => x.id === itemId)?.text.en ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs text-muted-foreground">
        The answer choices are the prototype's stand-ins (a question's choices live in the database). "Record an Asset Reading" on an asset question is not rebuilt.
      </p>
    </TodayCard>
  );
};
