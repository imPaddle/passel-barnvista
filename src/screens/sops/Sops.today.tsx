import { Fragment, useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { FileText, History, Mail, Pencil, PenSquare } from "lucide-react";
import {
  DIVISIONS,
  SOP_CATEGORIES,
  TODAY_ROLE_NAMES,
  currentVersion,
  fullName,
  matchesAnyRule,
  readingHistory,
  signOffOf,
  signSop,
  sopById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type Sop,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { DocumentIcons } from "@/screens/training/TodayParts";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLabel, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

type Step = "documents" | "read" | "history";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

/**
 * The current application has no SOP or SDS type and no sub-category list we
 * have seen: these two stand in for the Sub Category and Description columns.
 */
// TBC: real option list (document sub-categories)
const subCategory = (sop: Sop) => (sop.kind === "SDS" ? "Safety Data Sheets" : "Procedures");
const description = (sop: Sop) => (sop.kind === "SDS" ? "Safety data sheet from the supplier." : "Standard operating procedure.");

const SORTS = ["Title", "Publish Date", "Modify Date", "Description"] as const;

/**
 * SOPs and sign-off, Today (spec 4.5, D12): where a procedure lives in the
 * current application, in three steps.
 *
 *   1. Documents                              the library: one file per document
 *   2. Protocol / Training (Mark As Read)     the same document again, to sign
 *   3. Reading History                        one line per read, with no version
 *
 * The labels and their order on Documents (list, filters and the add / edit
 * form) come from a read-only reading of that page's markup; Protocol /
 * Training is the list built in Chat B. The Reading History layout is rebuilt
 * from the fields of today's read log and says so. No code is copied.
 *
 * Mark As Read works on the shared records (it signs the current version, as
 * the document row in Activity Alerts does). The add / edit form stores nothing.
 */
export const SopsToday = () => {
  const [params] = useSearchParams();
  const { id } = useParams();
  const to = useScreenTo();
  const state = useDomain();
  const raw = params.get("step");
  // A document's own route opens on the step where it is signed today.
  const step: Step = raw === "read" || raw === "history" || raw === "documents" ? raw : id ? "read" : "documents";
  const base = id ? `/sops/${id}` : "/sops";
  const earlier = state.sops.reduce((n, s) => n + s.versions.length - 1, 0);

  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={[
          { label: "Documents", to: to(id ? `${base}?step=documents` : base) },
          { label: "Protocol / Training (Mark As Read)", to: to(`${base}?step=read`) },
          { label: "Reading History", to: to(`${base}?step=history`) },
        ]}
        current={step === "documents" ? 0 : step === "read" ? 1 : 2}
        note={
          <span data-testid="today-sops-note">
            Today a document holds one file. Uploading a new one replaces it: <strong>{earlier} earlier versions</strong> in these records would be gone, and the reading log does not say
            which file a person read.
          </span>
        }
      />
      {step === "documents" && (params.get("add") === "1" || params.get("edit") ? <DocumentForm /> : <Documents />)}
      {step === "read" && <MarkAsRead focusId={id} />}
      {step === "history" && <ReadingHistory focusId={params.get("doc") ?? id ?? null} base={base} />}
    </div>
  );
};

// ---------------------------------------------------------------------------
// 1. Documents
// ---------------------------------------------------------------------------

const Documents = () => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  // "Can Add Documents?" is a flag on the user profile today; the prototype gives it to admins and SOP publishers.
  const canAdd = person.role === "admin" || person.sopPublisher;
  const blank = { sub: "", active: "", keyword: "", sort: "Title" as (typeof SORTS)[number] };
  const [draft, setDraft] = useState(blank);
  const [filters, setFilters] = useState(blank);
  const [closed, setClosed] = useState<string[]>([]);

  const rows = state.sops
    .filter((s) => !filters.sub || subCategory(s) === filters.sub)
    // Every document in the demo data is active.
    .filter(() => filters.active !== "Inactive")
    .filter((s) => !filters.keyword.trim() || `${s.title} ${description(s)}`.toLowerCase().includes(filters.keyword.trim().toLowerCase()))
    .sort((a, b) =>
      filters.sort === "Publish Date" ? a.versions[0].publishedAt.localeCompare(b.versions[0].publishedAt)
      : filters.sort === "Modify Date" ? currentVersion(b).publishedAt.localeCompare(currentVersion(a).publishedAt)
      : filters.sort === "Description" ? description(a).localeCompare(description(b)) || a.title.localeCompare(b.title)
      : a.title.localeCompare(b.title),
    );
  const categories = SOP_CATEGORIES.filter((c) => rows.some((r) => r.category === c));

  return (
    <TodayCard title="Documents" icon={<FileText className="h-5 w-5" aria-hidden />}>
      {canAdd && (
        <p className="mb-3">
          <Link to={to("/sops?add=1")} className={todayButtonPrimary} data-testid="today-doc-add">Add New Document</Link>
        </p>
      )}
      <fieldset className="mb-4 rounded border border-border p-3" data-testid="today-doc-filters">
        <legend className="px-1 text-sm font-semibold">Filters</legend>
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Sub-Category Filter</span>
            <select value={draft.sub} onChange={(e) => setDraft({ ...draft, sub: e.target.value })} className={cn(todayInput, "w-48")}>
              <option value="">-- All --</option>
              <option>Procedures</option>
              <option>Safety Data Sheets</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Active Filter</span>
            <select value={draft.active} onChange={(e) => setDraft({ ...draft, active: e.target.value })} className={cn(todayInput, "w-32")}>
              <option value="">-- All --</option>
              <option>Active</option>
              <option>Inactive</option>
            </select>
          </label>
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Keyword Filter</span>
            <input value={draft.keyword} onChange={(e) => setDraft({ ...draft, keyword: e.target.value })} className={cn(todayInput, "w-48")} />
          </label>
          <label className="flex flex-col gap-1">
            <span className={todayLabel}>Sort By</span>
            <select value={draft.sort} onChange={(e) => setDraft({ ...draft, sort: e.target.value as (typeof SORTS)[number] })} className={cn(todayInput, "w-40")}>
              {SORTS.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <button type="button" className={todayButtonPrimary} onClick={() => setFilters(draft)} data-testid="today-doc-filter">Filter</button>
          <button type="button" className={todayButton} onClick={() => { setDraft(blank); setFilters(blank); }}>Clear</button>
        </div>
      </fieldset>

      <table className={todayTable} data-testid="today-doc-table">
        <thead>
          <tr>
            {["Sub Category", "Title", "Publish Date", "Modify Date", "Description", "Action"].map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={6}>There are no Documents.</td>
            </tr>
          )}
          {categories.map((category) => {
            const isClosed = closed.includes(category);
            return (
              <Fragment key={category}>
                <tr>
                  <th colSpan={6} className="border-b border-border bg-muted px-3 py-2 text-left text-sm font-semibold">
                    <button
                      type="button"
                      aria-expanded={!isClosed}
                      onClick={() => setClosed(isClosed ? closed.filter((c) => c !== category) : [...closed, category])}
                      className="focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-primary"
                    >
                      {isClosed ? "+" : "−"} {category}
                    </button>
                  </th>
                </tr>
                {!isClosed &&
                  rows
                    .filter((r) => r.category === category)
                    .map((sop) => (
                      <tr key={sop.id} className="hover:bg-muted" data-testid="today-doc-row" data-sop={sop.id}>
                        <td className={cn(todayTd, "whitespace-nowrap")}>{subCategory(sop)}</td>
                        <td className={todayTd}>{sop.title}</td>
                        <td className={todayTd}>{formatDateToday(sop.versions[0].publishedAt)}</td>
                        <td className={todayTd}>{formatDateToday(currentVersion(sop).publishedAt)}</td>
                        <td className={todayTd}>{description(sop)}</td>
                        <td className={todayTd}>
                          <span className="inline-flex items-center gap-2">
                            <DocumentIcons title={sop.title} video={false} />
                            {canAdd && (
                              <Link to={to(`/sops?edit=${sop.id}`)} aria-label={`Edit document: ${sop.title}`} title="Edit Document" className={cn(todayLink, "inline-block")}>
                                <Pencil className="h-4 w-4" aria-hidden />
                              </Link>
                            )}
                            <Link to={to(outside("Email Document"))} aria-label={`Email document: ${sop.title}`} title="Email Document" className={cn(todayLink, "inline-block")}>
                              <Mail className="h-4 w-4" aria-hidden />
                            </Link>
                          </span>
                        </td>
                      </tr>
                    ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
      <p className="mt-3 text-xs italic text-muted-foreground">
        Publish Date is when the document was first added; Modify Date is the last time its file was replaced. Sub-categories and descriptions here are the prototype's stand-ins.
      </p>
    </TodayCard>
  );
};

/** Add / edit a document: today's thirteen fields, in today's order. Nothing is stored. */
const DocumentForm = () => {
  const state = useDomain();
  const to = useScreenTo();
  const [params] = useSearchParams();
  const editing = sopById(state, params.get("edit"));
  const [category, setCategory] = useState(editing?.category ?? "");
  const [sub, setSub] = useState(editing ? subCategory(editing) : "");
  const [name, setName] = useState(editing?.title ?? "");
  const [message, setMessage] = useState<{ failed: boolean; lines: string[] } | null>(null);

  const save = () => {
    const lines = [!category && "Category required", !sub && "Sub-Category required"].filter((l): l is string => Boolean(l));
    if (lines.length) return setMessage({ failed: true, lines });
    setMessage({
      failed: false,
      lines: [
        "Nothing is stored in the prototype.",
        editing
          ? "In BarnVista today, saving a new Document File here replaces the earlier file. No version is kept, the Modify Date changes, and nobody is asked to read it again."
          : "In BarnVista today, this adds the document to the library. To have it signed, it is added a second time under Protocol/Training.",
      ],
    });
  };

  const multi = (id: string, options: readonly string[]) => (
    <select id={id} multiple size={Math.min(4, options.length)} className={cn(todayInput, "h-auto w-80 py-1")} aria-describedby={`${id}-hint`}>
      {options.map((o) => (
        <option key={o}>{o}</option>
      ))}
    </select>
  );

  return (
    <TodayCard title="Documents" icon={<FileText className="h-5 w-5" aria-hidden />}>
      <p className="mb-3"><Link to={to("/sops")} className={todayLink}>Return To List</Link></p>
      {message && (
        <div role="alert" className={cn("mb-3 rounded border p-2 text-sm", message.failed ? "border-destructive text-destructive" : "border-border text-foreground")} data-testid="today-doc-message">
          {message.failed && <p className="font-semibold">Submittal failed</p>}
          <ul className={message.failed ? "list-disc pl-5" : ""}>{message.lines.map((line) => <li key={line}>{line}</li>)}</ul>
        </div>
      )}
      <p className="mb-2 text-xs text-muted-foreground">Required Items *</p>
      <div className="grid max-w-3xl grid-cols-[14rem_1fr] items-center gap-x-3 gap-y-2" data-testid="today-doc-form">
        <label className={todayLabel} htmlFor="doc-category">Category *</label>
        <select id="doc-category" value={category} onChange={(e) => setCategory(e.target.value)} className={cn(todayInput, "w-80")}>
          <option value="">--Please Select--</option>
          {SOP_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className={todayLabel} htmlFor="doc-sub">Sub-Category *</label>
        <select id="doc-sub" value={sub} onChange={(e) => setSub(e.target.value)} className={cn(todayInput, "w-80")}>
          <option value="">--Please Select--</option>
          <option>Procedures</option>
          <option>Safety Data Sheets</option>
        </select>
        <label className={todayLabel} htmlFor="doc-name">Document Name</label>
        <input id="doc-name" value={name} onChange={(e) => setName(e.target.value)} className={cn(todayInput, "w-80")} />
        <label className={todayLabel} htmlFor="doc-description">Description</label>
        <textarea id="doc-description" rows={2} defaultValue={editing ? description(editing) : ""} className={cn(todayInput, "h-auto w-80 py-1")} />
        <label className={todayLabel} htmlFor="doc-file">Document File</label>
        <span className="flex flex-col gap-1 text-sm">
          <span className="inline-flex items-center gap-2">
            <button type="button" id="doc-file" className={todayButton} disabled>Choose File</button>
            <span className="text-muted-foreground">No file chosen</span>
          </span>
          {editing && <span className="text-xs text-muted-foreground">Current file: {currentVersion(editing).fileName ?? `${editing.id}.${currentVersion(editing).fileType}`}. Any file type is accepted.</span>}
        </span>
        <label className={todayLabel} htmlFor="doc-publish">Publish Date</label>
        <input id="doc-publish" defaultValue={editing ? formatDateToday(editing.versions[0].publishedAt) : ""} placeholder="M/D/YYYY" className={cn(todayInput, "w-40")} />
        <span className={todayLabel}>Active</span>
        <span className="flex gap-4 text-sm">
          <label className="inline-flex items-center gap-1"><input type="radio" name="doc-active" defaultChecked /> Yes</label>
          <label className="inline-flex items-center gap-1"><input type="radio" name="doc-active" /> No</label>
        </span>
        <label className={todayLabel} htmlFor="doc-inactive">Inactivation Date</label>
        <input id="doc-inactive" placeholder="M/D/YYYY" className={cn(todayInput, "w-40")} />
        <span className={todayLabel}>Vendors Can View</span>
        <span className="flex gap-4 text-sm">
          <label className="inline-flex items-center gap-1"><input type="radio" name="doc-vendors" /> Yes</label>
          <label className="inline-flex items-center gap-1"><input type="radio" name="doc-vendors" defaultChecked /> No</label>
        </span>
        <label className={todayLabel} htmlFor="doc-which-vendors">Viewable By Which Vendors</label>
        <span>
          {multi("doc-which-vendors", ["Vendor A (stand-in)", "Vendor B (stand-in)"])}
          <span id="doc-which-vendors-hint" className="block text-xs text-muted-foreground">Select all that apply</span>
        </span>
        <label className={todayLabel} htmlFor="doc-roles">Viewable By Which User Roles</label>
        <span>
          {multi("doc-roles", TODAY_ROLE_NAMES)}
          <span id="doc-roles-hint" className="block text-xs text-muted-foreground">Select all that apply</span>
        </span>
        <label className={todayLabel} htmlFor="doc-sites">Assign To Sites</label>
        <span>
          {multi("doc-sites", state.sites.map((s) => s.name))}
          <span id="doc-sites-hint" className="block text-xs text-muted-foreground">Select all that apply</span>
        </span>
        <label className={todayLabel} htmlFor="doc-divisions">Assign To Divisions</label>
        <span>
          {multi("doc-divisions", DIVISIONS)}
          <span id="doc-divisions-hint" className="block text-xs text-muted-foreground">Select all that apply</span>
        </span>
      </div>
      <p className="mt-4 flex gap-2">
        <button type="button" className={todayButtonPrimary} onClick={save} data-testid="today-doc-save">Save</button>
        <button type="button" className={todayButton} onClick={() => setMessage({ failed: false, lines: ["Nothing is stored in the prototype. In BarnVista today, Delete removes the document and its file."] })}>Delete</button>
      </p>
    </TodayCard>
  );
};

// ---------------------------------------------------------------------------
// 2. Protocol / Training (Mark As Read)
// ---------------------------------------------------------------------------

const MarkAsRead = ({ focusId }: { focusId?: string }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const mine = state.sops.filter((s) => matchesAnyRule(person, s.audience)).sort((a, b) => a.title.localeCompare(b.title));
  const categories = SOP_CATEGORIES.filter((c) => mine.some((s) => s.category === c));

  return (
    <TodayCard title="Protocol / Training" icon={<PenSquare className="h-5 w-5" aria-hidden />}>
      <p className="mb-3 text-sm text-muted-foreground">
        The documents {fullName(person)} is asked to sign. Today each is a second copy of the document, added under Protocol/Training, with a Mark As Read button. Nothing checks that the file was
        opened.
      </p>
      <table className={todayTable} data-testid="today-sop-read">
        <thead>
          <tr>
            {["Title", "Read", "Sub Category", "Assignment Date", "Description", "Action"].map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {mine.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={6}>There are no Protocol / Training items.</td>
            </tr>
          )}
          {categories.map((category) => (
            <Fragment key={category}>
              <tr>
                <th colSpan={6} className="border-b border-border bg-muted px-3 py-2 text-left text-sm font-semibold">{category}</th>
              </tr>
              {mine
                .filter((s) => s.category === category)
                .map((sop) => {
                  const version = currentVersion(sop);
                  const read = signOffOf(state, sop.id, person.id, version.number);
                  return (
                    <tr key={sop.id} className={cn("hover:bg-muted", sop.id === focusId && "bg-muted/60")} data-testid="today-sop-read-row" data-sop={sop.id} data-read={read ? "yes" : "no"}>
                      <td className={todayTd}>{sop.title}</td>
                      <td className={todayTd}>
                        {read ? (
                          <span className="whitespace-nowrap">Read {formatDateToday(read.signedAt)}</span>
                        ) : (
                          <button type="button" className={todayButton} onClick={() => updateDomain((s) => signSop(s, sop.id, person.id))} data-testid="today-sop-mark">
                            Mark As Read
                          </button>
                        )}
                      </td>
                      <td className={cn(todayTd, "whitespace-nowrap")}>{subCategory(sop)}</td>
                      <td className={todayTd}>{formatDateToday(version.publishedAt)}</td>
                      <td className={todayTd}>{description(sop)}</td>
                      <td className={todayTd}>
                        <span className="inline-flex items-center gap-2">
                          <DocumentIcons title={sop.title} video={false} />
                          <Link to={to(`/sops?step=history&doc=${sop.id}`)} aria-label={`Reading history: ${sop.title}`} title="Reading History" className={cn(todayLink, "inline-block")}>
                            <History className="h-4 w-4" aria-hidden />
                          </Link>
                        </span>
                      </td>
                    </tr>
                  );
                })}
            </Fragment>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs italic text-muted-foreground">
        The list shows what is on the screen today: no version number and no line saying what changed. The Assignment Date is the date the current file was published in the prototype's records.
      </p>
    </TodayCard>
  );
};

// ---------------------------------------------------------------------------
// 3. Reading History
// ---------------------------------------------------------------------------

const ReadingHistory = ({ focusId, base }: { focusId: string | null; base: string }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const to = useScreenTo();
  const navigate = useNavigate();
  const sorted = [...state.sops].sort((a, b) => a.title.localeCompare(b.title));
  const sop = sopById(state, focusId) ?? sorted.find((s) => s.audience.length > 0) ?? sorted[0];
  const [perPage, setPerPage] = useState(10);
  useEffect(() => setPerPage(10), [sop?.id]);
  if (!sop) return null;

  const rows = readingHistory(state, sop.id, person);
  const people = new Set(rows.map((r) => r.person.id)).size;
  const shown = rows.slice(0, perPage);

  return (
    <TodayCard title="Reading History" icon={<History className="h-5 w-5" aria-hidden />}>
      <label className="mb-3 flex flex-wrap items-center gap-2 text-sm">
        <span className={todayLabel}>Document</span>
        <select value={sop.id} onChange={(e) => navigate(to(`${base}?step=history&doc=${e.target.value}`))} className={cn(todayInput, "w-96")} data-testid="today-history-doc">
          {sorted.map((s) => (
            <option key={s.id} value={s.id}>{s.title}</option>
          ))}
        </select>
      </label>
      <p className="mb-3 rounded border border-dashed border-primary/60 bg-primary/5 px-3 py-2 text-sm" data-testid="today-history-note" data-lines={rows.length} data-people={people} data-versions={sop.versions.length}>
        <strong>{rows.length} {rows.length === 1 ? "line" : "lines"} for {people} {people === 1 ? "person" : "people"}.</strong> This document's file has been replaced {sop.versions.length - 1} {sop.versions.length - 1 === 1 ? "time" : "times"}. The log keeps the date
        of each read and nothing about which file was read, so it cannot answer "who has read the current one?"
      </p>
      <table className={todayTable} data-testid="today-history-table">
        <thead>
          <tr>
            {["User", "Read Date", "Trainer", "Verified"].map((h) => (
              <th key={h} className={todayTh}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 && (
            <tr>
              <td className={todayTd} colSpan={4}>There is no reading history.</td>
            </tr>
          )}
          {shown.map((r, i) => (
            <tr key={`${r.person.id}-${r.readAt}-${i}`} className="hover:bg-muted" data-testid="today-history-row">
              <td className={todayTd}>{fullName(r.person)}</td>
              <td className={todayTd}>{formatDateToday(r.readAt)}</td>
              <td className={todayTd} />
              <td className={todayTd} />
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 10 && (
        <label className="mt-3 flex items-center gap-2 text-sm">
          Items per page
          <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className={todayInput} data-testid="today-history-paging">
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={rows.length}>All</option>
          </select>
        </label>
      )}
      <p className="mt-3 text-xs italic text-muted-foreground">
        This layout is the prototype's reading of today's read log (user, read date, trainer, verified); the pop-up itself has not been seen. The log's Last 4 SSN field is left out. An employee
        sees their own lines; a manager, their reports'.
      </p>
    </TodayCard>
  );
};
