import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { CalendarDays, ClipboardList, FileText, GraduationCap, ListChecks, Video } from "lucide-react";
import {
  ACTIVITY_FUNCTIONS,
  SITE_TYPES,
  TODAY_ROLE_NAMES,
  TRAINING_CATEGORIES,
  TRAINING_SUB_CATEGORIES,
  readRequirements,
  todayTitle,
  useDomain,
  type DemoState,
  type Training,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, TodayStepStrip, todayButton, todayButtonPrimary, todayInput, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

/**
 * Create a training, Today (spec 4.2, D12). What Modernized does on one
 * screen is five separate admin pages in the current application, each
 * reached from the Utility page, walked here with the step strip:
 *
 *   1. Manage Videos             a name and a URL pasted from wherever the
 *                                video was uploaded
 *   2. Manage Protocol/Training  the document form (16 fields)
 *   3. Testing Admin             the test form (16 fields), then the list
 *   4. Edit Test Questions       one form per question, 20 choice boxes
 *   5. Schedules                 Date Type and day counts
 *
 * Field labels and their order follow the current screens (project doc
 * `context/discovery-review.md`, screen details 3, 5, 6 and 8). The forms can
 * be typed into and validate the way today's do, but nothing typed here is
 * stored: the walk shows the path, and the Modernized side does the work.
 */

type StepKey = "videos" | "protocol" | "testing" | "questions" | "schedules";

type FieldKind = "text" | "textarea" | "date" | "file" | "select" | "yesno" | "checklist" | "list";

interface FieldDef {
  name: string;
  label: string;
  kind: FieldKind;
  required?: boolean;
  options?: readonly string[];
  /** Prefilled value when an existing training is opened. */
  value?: string | string[];
}

interface StepDef {
  key: StepKey;
  /** The page's name in the walk and in the Utility menu. */
  label: string;
  /** The page's own heading. */
  heading: string;
  icon: ReactNode;
  fields: FieldDef[];
  /** Extra controls on the page that are not simple fields (the 20 choice boxes and their checkboxes). */
  extraControls?: number;
}

/** Real: the Date Types exactly as today's Schedules page shows them. */
const DATE_TYPES = ["UserCreateDate", "UserStartDate", "ActivityFunctionAssignmentDate", "ActivityFunctionAssignmentDateRecurring", "TargetDateRecurring"] as const;
/** Real: the Answer Types of today's question editor. */
const ANSWER_TYPES = ["Dropdown", "Radio", "Text", "Checkboxes"] as const;
const CHOICE_COUNT = 20;
/** Where every one of these pages is reached from today. */
const UTILITY_GROUP = "Protocol/Training, Testing, Document Management";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

/** The five pages and their fields, prefilled when an existing training is being edited. */
const stepsFor = (state: DemoState, training: Training | undefined): StepDef[] => {
  const title = training ? todayTitle(training) : "";
  const test = training?.endTest ?? null;
  const needs = training ? readRequirements(training) : null;
  const yes = (on: boolean | undefined) => (training ? (on ? "Yes" : "No") : "");
  const documents = state.trainings.filter((t) => t.status === "published").map(todayTitle);
  const tests = state.trainings.filter((t) => t.status === "published" && t.endTest).map((t) => `${todayTitle(t)} Test`);
  const sites = state.sites.map((s) => s.name);
  // TBC: real option list (owner and vendor company names live in the database; the vendors are invented)
  const owners = ["Passel Farms"];
  const vendors = ["Prairie Line Electric", "Midstate Mechanical", "Northfork Plumbing"];
  const q1 = test?.questions[0];

  return [
    {
      key: "videos", label: "Manage Videos", heading: "Video Library", icon: <Video className="h-5 w-5" aria-hidden />,
      fields: [
        { name: "videoName", label: "Video Name", kind: "text", required: true, value: title },
        // The address is invented: today the video lives on an outside video site and only its link is stored.
        { name: "videoUrl", label: "Video Url", kind: "text", required: true, value: training ? `https://video-host.example/watch/${training.id}` : "" },
        { name: "videoDescription", label: "Description", kind: "textarea", value: training?.description.en },
        { name: "allOwners", label: "All Owners can use this Video?", kind: "yesno", value: yes(false) },
        { name: "whichOwners", label: "Which Owners can use this Video?", kind: "checklist", options: owners, value: training ? owners : [] },
        { name: "allVendors", label: "All Vendors can use this Video?", kind: "yesno", value: yes(false) },
        { name: "whichVendors", label: "Which Vendors can use this Video?", kind: "checklist", options: vendors },
      ],
    },
    {
      key: "protocol", label: "Manage Protocol/Training", heading: "Protocol / Training", icon: <FileText className="h-5 w-5" aria-hidden />,
      fields: [
        { name: "category", label: "Category", kind: "select", required: true, options: TRAINING_CATEGORIES, value: training?.category },
        { name: "subCategory", label: "Sub-Category", kind: "select", options: TRAINING_SUB_CATEGORIES, value: training?.subCategory },
        { name: "documentName", label: "Document Name", kind: "text", required: true, value: title },
        { name: "description", label: "Description", kind: "textarea", value: training?.description.en },
        { name: "documentFile", label: "Document File", kind: "file" },
        { name: "publishDate", label: "Publish Date", kind: "date", required: true, value: training?.publishedAt ? formatDateToday(training.publishedAt) : "" },
        { name: "inactivationDate", label: "Inactivation Date", kind: "date" },
        { name: "readingRequired", label: "Reading Required", kind: "yesno", value: yes(true) },
        { name: "vendorsCanView", label: "Vendors Can View", kind: "yesno", value: yes(false) },
        { name: "viewableRoles", label: "Viewable By Which User Roles", kind: "checklist", options: TODAY_ROLE_NAMES, value: training ? [...TODAY_ROLE_NAMES] : [] },
        { name: "signoffRoles", label: "Signoff Required By Which User Roles", kind: "checklist", options: TODAY_ROLE_NAMES, value: training ? ["Employee"] : [] },
        { name: "ssnRequired", label: "Last 4 SSN Required", kind: "yesno", value: yes(needs?.ssn) },
        { name: "trainerRequired", label: "Trainer Initials Required", kind: "yesno", value: yes(needs?.trainer) },
        { name: "sites", label: "Assign To Sites", kind: "list", options: sites },
        { name: "activityFunctions", label: "Activity Functions", kind: "list", options: ACTIVITY_FUNCTIONS },
        { name: "siteTypes", label: "Site Types", kind: "list", options: SITE_TYPES },
      ],
    },
    {
      key: "testing", label: "Testing Admin", heading: "Testing Admin", icon: <GraduationCap className="h-5 w-5" aria-hidden />,
      fields: [
        { name: "category", label: "Category", kind: "select", required: true, options: TRAINING_CATEGORIES, value: test ? training?.category : "" },
        { name: "subCategory", label: "Sub-Category", kind: "select", options: TRAINING_SUB_CATEGORIES, value: test ? training?.subCategory : "" },
        { name: "testName", label: "Test Name", kind: "text", required: true, value: test ? `${title} Test` : "" },
        { name: "description", label: "Description", kind: "textarea", value: test ? training?.description.en : "" },
        { name: "publishDate", label: "Publish Date", kind: "date", required: true, value: test && training?.publishedAt ? formatDateToday(training.publishedAt) : "" },
        { name: "active", label: "Active", kind: "yesno", value: test ? "Yes" : "" },
        { name: "inactivationDate", label: "Inactivation Date", kind: "date" },
        { name: "passing", label: "Passing %", kind: "text", required: true, value: test ? String(test.passingPercent) : "" },
        { name: "vendorsCanView", label: "Vendors Can View", kind: "yesno", value: test ? "No" : "" },
        { name: "viewableRoles", label: "Viewable By Which User Roles", kind: "checklist", options: TODAY_ROLE_NAMES, value: test ? [...TODAY_ROLE_NAMES] : [] },
        { name: "completionRoles", label: "Completion Required By Which User Roles", kind: "checklist", options: TODAY_ROLE_NAMES, value: test ? ["Employee"] : [] },
        { name: "createAlerts", label: "Create Alerts?", kind: "yesno", value: test ? "Yes" : "" },
        { name: "documents", label: "Associated Documents", kind: "list", options: documents, value: test ? [title] : [] },
        { name: "sites", label: "Assign To Sites", kind: "list", options: sites },
        { name: "activityFunctions", label: "Activity Functions", kind: "list", options: ACTIVITY_FUNCTIONS },
        { name: "siteTypes", label: "Site Types", kind: "list", options: SITE_TYPES },
      ],
    },
    {
      key: "questions", label: "Edit Test Questions", heading: "Edit Test Questions", icon: <ListChecks className="h-5 w-5" aria-hidden />,
      // Each of the 20 choices is a text box and a correct-answer checkbox.
      extraControls: CHOICE_COUNT * 2,
      fields: [
        { name: "questionNumber", label: "Question Number", kind: "text", required: true, value: q1 ? "1" : "" },
        { name: "question", label: "Question", kind: "textarea", required: true, value: q1?.prompt.en },
        { name: "answerType", label: "Answer Type", kind: "select", required: true, options: ANSWER_TYPES, value: q1 ? (q1.type === "multiSelect" ? "Checkboxes" : "Radio") : "" },
        { name: "answerRequired", label: "Answer Required", kind: "yesno", value: q1 ? "Yes" : "" },
        { name: "imageFile", label: "Image File", kind: "file" },
      ],
    },
    {
      key: "schedules", label: "Schedules", heading: "Testing and Protocol/Training Schedules", icon: <CalendarDays className="h-5 w-5" aria-hidden />,
      fields: [
        { name: "scheduleName", label: "Schedule Name", kind: "text", required: true, value: training ? `${title} - every ${training.expirationDays} days` : "" },
        { name: "dateType", label: "Date Type", kind: "select", required: true, options: DATE_TYPES, value: training ? "TargetDateRecurring" : "" },
        { name: "activityFunction", label: "Activity Function", kind: "select", options: ACTIVITY_FUNCTIONS },
        { name: "numberOfDays", label: "# of Days", kind: "text", value: training ? String(training.expirationDays) : "" },
        { name: "daysPastDue", label: "Days Past Due", kind: "text", value: training ? "30" : "" },
        { name: "targetDate", label: "Target Date", kind: "date" },
        { name: "protocolItems", label: "Protocol/Training", kind: "list", options: documents, value: training ? [title] : [] },
        { name: "tests", label: "Tests", kind: "list", options: tests, value: test ? [`${title} Test`] : [] },
        { name: "sortOrder", label: "Sort Order", kind: "text", value: training ? "1" : "" },
      ],
    },
  ];
};

/** Every form control a page puts in front of the admin. */
const controlCount = (step: StepDef): number => step.fields.length + (step.extraControls ?? 0);

export const CreateTrainingToday = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const state = useDomain();
  const to = useScreenTo();

  const training = id ? state.trainings.find((t) => t.id === id && t.status === "published") : undefined;
  const base = id ? `/training/${id}/edit` : "/training/new";
  const steps = stepsFor(state, training);
  const requested = params.get("step");
  const current = Math.max(0, steps.findIndex((s) => s.key === requested));
  const step = steps[current];
  const total = steps.reduce((n, s) => n + controlCount(s), 0);
  const link = (key: StepKey) => to(key === "videos" ? base : `${base}?step=${key}`);

  if (id && !training) {
    return (
      <div className="min-w-[900px]">
        <TodayCard title="Protocol / Training" icon={<FileText className="h-5 w-5" aria-hidden />}>
          <p className="text-sm">This item was not found.</p>
          <p className="mt-2 text-sm">
            <Link to={to("/training?step=protocol")} className={todayLink}>Return To List</Link>
          </p>
        </TodayCard>
      </div>
    );
  }

  return (
    <div className="min-w-[900px]">
      <TodayStepStrip
        steps={steps.map((s) => ({ label: s.label, to: link(s.key) }))}
        current={current}
        note="Today a training with a video and a test is set up on five separate admin pages, each opened from the Utility page."
      />
      {/* The prototype's own tally, counted from the fields these five pages render. */}
      <p data-testid="today-field-count" className="mb-4 rounded border border-dashed border-primary/60 bg-primary/5 px-3 py-2 text-sm">
        <strong>
          {steps.length} screens, {total} form fields
        </strong>{" "}
        to create one training today. This screen: {controlCount(step)} of them.
      </p>

      <StepPage key={`${id ?? "new"}-${step.key}`} step={step} training={training} state={state} next={steps[current + 1]} nextTo={steps[current + 1] ? link(steps[current + 1].key) : null} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// One page of the walk
// ---------------------------------------------------------------------------

const StepPage = ({ step, training, state, next, nextTo }: { step: StepDef; training: Training | undefined; state: DemoState; next: StepDef | undefined; nextTo: ReturnType<ReturnType<typeof useScreenTo>> | null }) => {
  const to = useScreenTo();
  const [missing, setMissing] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const empty = step.fields.filter((f) => f.required && !String(data.get(f.name) ?? "").trim()).map((f) => f.label);
    setMissing(empty.length ? empty : null);
    setSaved(empty.length === 0);
  };

  return (
    <>
      <TodayCard title={step.heading} icon={step.icon}>
        <p className="mb-3 text-xs text-muted-foreground">
          Utility » {UTILITY_GROUP} » {step.label}
        </p>

        {step.key === "videos" && <VideoList state={state} />}
        {step.key === "questions" && training?.endTest && <QuestionList training={training} />}

        <form onSubmit={submit} noValidate>
          {missing && (
            <div role="alert" className="mb-3 rounded border border-destructive bg-destructive/10 p-3 text-sm text-destructive">
              <p className="font-semibold">Submittal failed</p>
              <p className="mt-1">Required Items</p>
              <ul className="ml-5 list-disc">
                {missing.map((label) => (
                  <li key={label}>{label}</li>
                ))}
              </ul>
            </div>
          )}

          <table className="w-full min-w-[760px] border-collapse text-sm">
            <tbody>
              {step.fields.map((field) => (
                <tr key={field.name}>
                  <th scope="row" className="w-72 border-b border-border px-3 py-2 text-right align-top font-semibold">
                    <label htmlFor={`today-${step.key}-${field.name}`}>
                      {field.label}
                      {field.required && <span className="text-destructive"> *</span>}
                    </label>
                  </th>
                  <td className="border-b border-border px-3 py-2">
                    <FieldControl id={`today-${step.key}-${field.name}`} field={field} />
                  </td>
                </tr>
              ))}
              {step.key === "questions" && <ChoiceRows training={training} />}
            </tbody>
          </table>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="submit" className={todayButtonPrimary}>Save</button>
            {training && <Link to={to(outside("Delete"))} className={todayButton}>Delete</Link>}
            {step.key === "questions" && <Link to={to(outside("Owner Test Questions"))} className={todayButton}>Owner Test Questions</Link>}
            {step.key === "testing" && <Link to={to(outside("Edit Target Dates"))} className={todayButton}>Edit Target Dates</Link>}
            <Link to={to("/training?step=protocol")} className={todayLink}>Return To List</Link>
          </div>
        </form>

        {step.key === "testing" && <TestList state={state} />}
      </TodayCard>

      {saved && (
        <p role="status" className="mt-3 rounded border border-dashed border-primary/60 bg-primary/5 px-3 py-2 text-sm">
          <strong>Prototype note:</strong> the Today walk does not store what is typed here.{" "}
          {next && nextTo ? (
            <>
              In BarnVista the next page is a different entry on the Utility page: <Link to={nextTo} className={todayLink}>{next.label}</Link>.
            </>
          ) : (
            <>In BarnVista this was the last of the five pages. Nothing shows the admin what the employee will see.</>
          )}
        </p>
      )}
    </>
  );
};

/** One of today's plain form controls. Uncontrolled: the walk does not keep what is typed. */
const FieldControl = ({ id, field }: { id: string; field: FieldDef }) => {
  const value = typeof field.value === "string" ? field.value : "";
  const picked = Array.isArray(field.value) ? field.value : [];
  switch (field.kind) {
    case "textarea":
      return <textarea id={id} name={field.name} defaultValue={value} rows={3} className={cn(todayInput, "h-auto w-full max-w-xl py-1")} />;
    case "date":
      return <input id={id} name={field.name} type="text" defaultValue={value} placeholder="mm/dd/yyyy" className={cn(todayInput, "w-32")} />;
    case "file":
      return <input id={id} name={field.name} type="file" className="text-sm" />;
    case "select":
      return (
        <select id={id} name={field.name} defaultValue={value} className={cn(todayInput, "min-w-56")}>
          <option value="">Select</option>
          {field.options?.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    case "yesno":
      return (
        <span id={id} role="radiogroup" aria-label={field.label} className="inline-flex items-center gap-4">
          {["Yes", "No"].map((o) => (
            <label key={o} className="inline-flex items-center gap-1.5">
              <input type="radio" name={field.name} value={o} defaultChecked={value === o} />
              {o}
            </label>
          ))}
        </span>
      );
    case "checklist":
      return (
        <span id={id} role="group" aria-label={field.label} className="flex flex-wrap gap-x-5 gap-y-1">
          {field.options?.map((o) => (
            <label key={o} className="inline-flex items-center gap-1.5">
              <input type="checkbox" name={field.name} value={o} defaultChecked={picked.includes(o)} />
              {o}
            </label>
          ))}
        </span>
      );
    case "list":
      return (
        <select id={id} name={field.name} multiple size={5} defaultValue={picked} className={cn(todayInput, "h-auto min-w-72 py-1")}>
          {field.options?.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      );
    default:
      return <input id={id} name={field.name} type="text" defaultValue={value} className={cn(todayInput, "w-full max-w-md")} />;
  }
};

/** Choice 1 to Choice 20, each with its correct-answer checkbox, shown for every question as today. */
const ChoiceRows = ({ training }: { training: Training | undefined }) => {
  const question = training?.endTest?.questions[0];
  return (
    <>
      {Array.from({ length: CHOICE_COUNT }, (_, i) => {
        const choice = question?.choices[i];
        const id = `today-choice-${i + 1}`;
        return (
          <tr key={i}>
            <th scope="row" className="w-72 border-b border-border px-3 py-1.5 text-right align-middle font-semibold">
              <label htmlFor={id}>Choice {i + 1}</label>
            </th>
            <td className="border-b border-border px-3 py-1.5">
              <span className="flex items-center gap-3">
                <input id={id} name={`choice${i + 1}`} type="text" defaultValue={choice?.text.en ?? ""} className={cn(todayInput, "w-full max-w-md")} />
                <label className="inline-flex items-center gap-1.5 whitespace-nowrap">
                  <input type="checkbox" name={`correct${i + 1}`} defaultChecked={Boolean(choice && question?.correctChoiceIds.includes(choice.id))} />
                  Correct Answer
                </label>
              </span>
            </td>
          </tr>
        );
      })}
    </>
  );
};

// ---------------------------------------------------------------------------
// The lists these pages carry
// ---------------------------------------------------------------------------

const published = (state: DemoState) => state.trainings.filter((t) => t.status === "published");

/** Video Library: one row per video. Today a video is only a name and a link to somewhere else. */
const VideoList = ({ state }: { state: DemoState }) => {
  const to = useScreenTo();
  return (
    <div className="mb-5">
      <table className={todayTable}>
        <thead>
          <tr>
            <th className={todayTh}>Video ID</th>
            <th className={todayTh}>Video Name</th>
            <th className={todayTh}>Description</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {published(state).map((t, i) => (
            <tr key={t.id}>
              <td className={cn(todayTd, "tabular-nums")}>{101 + i}</td>
              <td className={todayTd}>{todayTitle(t)}</td>
              <td className={todayTd}>{t.description.en}</td>
              <td className={todayTd}>
                <Link to={to(`/training/${t.id}/edit`)} className={todayLink}>Edit</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mb-2 mt-5 text-base font-semibold">Add Video</p>
    </div>
  );
};

/** The test's questions, above the single-question form. */
const QuestionList = ({ training }: { training: Training }) => (
  <div className="mb-5">
    <p className="mb-2 text-sm">
      Test: <strong>{todayTitle(training)} Test</strong>
    </p>
    <table className={cn(todayTable, "min-w-[640px]")}>
      <thead>
        <tr>
          <th className={todayTh}>Question Number</th>
          <th className={todayTh}>Question</th>
          <th className={todayTh}>Answer Type</th>
          <th className={todayTh}>Action</th>
        </tr>
      </thead>
      <tbody>
        {training.endTest?.questions.map((q, i) => (
          <tr key={q.id}>
            <td className={cn(todayTd, "tabular-nums")}>{i + 1}</td>
            <td className={todayTd}>{q.prompt.en}</td>
            <td className={todayTd}>{q.type === "multiSelect" ? "Checkboxes" : "Radio"}</td>
            <td className={cn(todayTd, "text-muted-foreground")}>{i === 0 ? "Editing" : "Edit"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

/** Testing Admin's list of tests, under the form. */
const TestList = ({ state }: { state: DemoState }) => {
  const to = useScreenTo();
  const [note, setNote] = useState(false);
  const rows = published(state).filter((t) => t.endTest);
  const passedPercent = (trainingId: string): string => {
    const attempts = state.assignments.filter((a) => a.trainingId === trainingId).flatMap((a) => a.attempts);
    return attempts.length ? `${Math.round((attempts.filter((a) => a.passed).length / attempts.length) * 100)}%` : "";
  };
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-base font-semibold">
          <ClipboardList className="h-4 w-4" aria-hidden />
          Tests
        </p>
        <button type="button" className={todayButton} onClick={() => setNote(true)}>Export to Excel</button>
      </div>
      {note && <p className="mb-2 text-xs italic text-muted-foreground">No file is produced in the prototype.</p>}
      <table className={todayTable}>
        <thead>
          <tr>
            <th className={todayTh}>Status</th>
            <th className={todayTh}>% Passed</th>
            <th className={todayTh}>Sub Category</th>
            <th className={todayTh}>Title</th>
            <th className={todayTh}>Next Target Date</th>
            <th className={todayTh}>Description</th>
            <th className={todayTh}>Documents</th>
            <th className={todayTh}>Action</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => (
            <tr key={t.id}>
              <td className={todayTd}>Active</td>
              <td className={cn(todayTd, "tabular-nums")}>{passedPercent(t.id)}</td>
              <td className={todayTd}>{t.subCategory}</td>
              <td className={todayTd}>{todayTitle(t)} Test</td>
              <td className={todayTd} />
              <td className={todayTd}>{t.description.en}</td>
              <td className={todayTd}>
                <FileText className="h-4 w-4" aria-label="Associated document" />
              </td>
              <td className={todayTd}>
                <Link to={to(`/training/${t.id}/edit?step=testing`)} className={todayLink}>Edit</Link>
                {" | "}
                <Link to={to(`/training/${t.id}/edit?step=questions`)} className={todayLink}>Edit Test Questions</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
