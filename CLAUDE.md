# Project instructions

This is a **clickable prototype of a modernized BarnVista for Passel Farms**,
built on the prototype-starter shell. It is a scoping prototype for a client
demo (held 2026-12-15), not the product: no real backend, sign-in, integrations or
data. These instructions set the handling rules, the quality bar and the reuse
contract; keep them current as the prototype grows.

The master brief (`plan/passel-prototype-plan.md`), the build spec
(`plan/build-spec.md`) and the discovery review (`context/discovery-review.md`)
live in the Claude project docs, not in this repo. Read the plan and the spec
before building; build only the section you were asked to build.

## Source handling (hard rules)

| Source | Where | Rule |
|---|---|---|
| Current BarnVista production source | `C:\dev\passel-barnvista-current` | **Read-only.** Never write, rename or delete anything there. Read it to learn screens, labels, flows and vocabulary. **Never copy code into this repo:** no markup, stylesheets, scripts, VB or SQL. The Today screens are rebuilt from scratch in this stack. |
| Secrets and configuration | `Web.config` and any other config in the source | Never copy secrets, connection strings, keys, config values or hostnames into this repo, a project doc or a chat. |
| Real data | The database backup (kept outside every connected folder) and anything in the source that names real people | Never open, stage or read the backup. No real employee, vendor or customer data enters this repo. |
| BarnVista and Passel Farms logos | `public/brand/` | The only assets taken from the client. Official files, used as supplied. Never redraw, recolor, crop or trace them. Other companies' logos in the source `images/` folder are never used. |
| The client's live system | Not connected | If access is ever given: signed in, read-only, one page at a time. Never bulk-fetch; never click Save, Submit or Delete. |
| Other Captios clients | Anywhere | Nothing confidential from another client enters this repo: no names, data, screenshots or copied configuration. |

If a task seems to need an exception to any row, stop and ask.

## Fiction rule

**Real words, invented everything else.**

- **Real** (from the scope document and the current app): screen names, field
  labels, column headers, option lists, statuses, report names and vocabulary
  (Site, Work Order, WO Type, Repair Type, Protocol/Training, Test, Passing %,
  Category / Sub-Category, Reports To, Activity Alerts, ...).
- **Invented:** every person, site, location, address, phone number, email,
  record, work order number, date, score, count and dollar amount.
- **Never in demo data:** the Passel staff named in the scope document, and the
  vendor staff, email addresses and phone numbers that appear in the source.
- Invented names must not be real Passel sites or employees by accident: use
  plainly generic site names and a varied, obviously made-up roster.
- Where a real option list is not known yet (it lives in the client's
  database), use a plausible placeholder and mark it in the code with
  `// TBC: real option list` so it can be swapped after the client confirms.
- Anything that is not real carries one of three short labels, drawn with
  `ProtoLabel` (the reasoning is in the project doc `plan/feasibility.md`):
  **New service** (not in BarnVista today: video upload and player, transcripts,
  suggestions, text messages, auto-spread, the Paylocity import, the document
  viewer), **Needs a decision** (a rule Passel has not confirmed: who approves a
  work order, the biosecurity movement rule, the aging threshold, push), and
  **Simulated** (exists today, faked here: email, Excel / PDF export, photos,
  materials). The push preview also says "Push needs an installed web app or
  the native app option." No explanatory paragraph goes with a label.

## Branding

Two marks, both in `public/brand/`, rendered only through `AppLogo`:

- **BarnVista wordmark** (the product): `barnvista-wordmark.svg` on light,
  `barnvista-wordmark-white.png` on dark. `<AppLogo />`.
- **Passel Farms mark** (the client): `passel-farms-mark.webp`, the round gold
  "PF". 300 px, so top-bar and avatar sizes only. `<AppLogo mark="passel" />`.

Where each goes:

- **Today** view: BarnVista wordmark only, as the live app shows it.
- **Modernized** view: BarnVista wordmark with the Passel Farms mark beside it in
  the top bar and on sign-in ("BarnVista for Passel Farms").
- **Demo bar** (the prototype's own strip): Passel Farms mark.

Colors and fonts are **provisional** until Passel confirms (plan doc >
Branding). BarnVista purple is `primary` / `brand`; burnt orange is
`brand-accent`; lilac is `brand-lilac`; Passel gold is `gold` and is an
**accent only** (badges, progress, highlights), never body text on white.
Body text is Open Sans (`font-sans`), headings Raleway (`font-heading`, applied
to `h1`-`h4` globally).

## Today / Modernized conventions

- One route per screen. The Today / Modernized switch picks which component
  renders; the Laptop / Phone switch renders the same route in a 390 px frame.
  Both are kept in the URL (`?view=today|modern&device=laptop|phone`).
- Screens live as pairs: `src/screens/<area>/<Screen>.today.tsx` and
  `<Screen>.modern.tsx`. Both read the same records from `src/domain/`.
- **Today** is faithful, warts included: same labels, same order, same wide
  tables at every width. It has its own scoped theme (`data-view="today"`) with
  its own tokens, so the raw-color lint rule still holds. Do not improve it.
- **Modernized** reuses the component catalog below, is responsive, and is
  designed phone-first for employee screens.

### How the pieces fit (built in Chat A)

- **Routes and roles: `src/demo/screens.ts`.** One `SCREENS` entry per route:
  the Today screens it replaces, the owning build chat, the roles that reach it,
  and the "What changed" items (quoted from the project request). `navFor()`
  gives the role-based Modernized navigation, in three sidebar sections
  (`NAV_GROUPS`: the person's own work, Team, Set up); `PHONE_TAB_ORDER` says
  which entries get a phone tab before the rest go under More. Add or change a
  screen here first.
- **`ViewLayout` + `Screen` (`src/demo/ViewLayout.tsx`).** Every screen route sits
  under `<Route element={<ViewLayout />}>` in `App.tsx` and renders
  `<Screen modern={<X />} today={<Y />} />`. `ViewLayout` writes the switches
  into the URL, shows the phone frame, sends a signed-out visitor to `/sign-in`,
  wraps the screen in `ModernShell` or `TodayShell`, and stops a role from
  opening a Modernized screen it does not have. A screen is added as a
  pair; it does not add layouts.
- **Built screens are listed in `BUILT` in `App.tsx`**, keyed by the route path
  from `screens.ts`. Every screen route is built; a new one adds its
  `{ modern, today }` pair there.
- **Taking a training: `src/domain/training.ts`** (pure functions over one
  assignment: `watchTo`, `answerInVideo`, `addAttempt`, `markAsRead`, applied with
  `updateDomain((s) => withAssignment(s, id, fn))`) and
  `src/domain/trainingContent.ts` (transcripts, in-video questions and test
  questions for the seeded trainings, in both languages). Both views use the same
  functions, so an attempt or a "Mark As Read" on one side shows on the other.
  `todayActivityAlerts()` is the Today reading of the same records and is what
  the bell counts.
- **Creating a training: `src/domain/trainingBuilder.ts`** (pure functions behind
  the one-screen builder, `/training/new` and `/training/:id/edit`). A training
  being built is a `Training` with `status: "draft"` (saved as you go; the
  builder resumes the person's open draft) and a `builder` field holding the
  suggested test questions not yet added. `withUploadedVideo()` stages the
  transcript and suggested test questions (one sample, labelled);
  **the builder has no questions during the video** (removed 2026-12-15: six
  sections, Video, Transcripts, End test, Details, Assign, Publish; a draft
  that still holds some has them dropped when it is opened; a published
  training keeps its own and the player is unchanged). `publishTraining()` publishes and creates one assignment per member
  of the chosen groups. Lists of trainings must skip drafts
  (`status === "published"`). The Today side of the same routes is the five-page
  walk in `CreateTraining.today.tsx`, whose field count is computed from the
  field definitions it renders.
- **Dashboards: `src/domain/dashboards.ts`** (pure functions behind
  `/dashboards`). `dashboardPeople()` is the viewer's scope narrowed by the
  group filters; `dashboardRows()` is one row per current assignment of a
  published training; `summarize()` gives Assigned / Complete / Not complete.
  **"Complete" there means finished (`progress === "completed"`), which is not
  Home's "compliance" (share not past due, `complianceFor`)**: say which one a
  figure shows. The Today side of the route is the three-step walk in
  `Dashboards.today.tsx` (Admin Dashboard, My Reports, Open Tests Report).
- **Work orders and alerts: `src/domain/workOrders.ts`** (pure functions behind
  `/work-orders` and `/alerts`). A work order is raised (`createWorkOrder`),
  waits for approval (`WorkOrder.approval`: awaiting / approved;
  `approveWorkOrder`. Send back / resubmit was taken off the screen in Chat H:
  the client asked for "review and approval" only. `sendBackWorkOrder` and
  `resubmitWorkOrder` remain in the domain file, unused) and is tracked
  through Pending / Open / Completed (`setWorkOrderStatus`, which archives on
  Completed and is the one function both views call). `trackerSteps()` feeds
  the tracker; each step raises `Alert` records. **Two rules there are invented
  and labelled "Needs a decision" on screen:** who approves (the site's
  maintenance primary or an admin; plan Question 28) and the biosecurity
  movement rule behind `dayPlan()` (`SITE_TIER_BY_TYPE`, a downtime between
  tiers; plan Question 27). `state.settings` holds the aging threshold and the
  downtime. The two wordings of an alert (today's and the modernized email /
  text / push) are composed in `src/screens/alerts/messages.ts`, not stored.
  What is open on `/work-orders` (tab, work order, add form, day-view person
  and order) lives in the URL. Work order content typed by people (issue, area,
  asset) and option-list values (WO Type, Repair Type) stay as entered in both
  languages.
- **Schedule: `src/domain/schedule.ts`** (pure functions behind `/schedule`).
  The calendar is a plan computed from the records, never stored:
  `personPlan()` places a person's open assignments and projected renewals in
  the next twelve months so that no two trainings of one category share a
  period (a month or a calendar quarter, `settings.spreadCadence`);
  `groupPlan()` adds the same plan up over a group. Past due items are listed
  apart and never rescheduled; people inside the onboarding window
  (`inOnboarding()`, `settings.onboardingDays`) keep their onboarding deadline.
  Dates the publisher set (`reason: "manual"`) and trainings already started
  are placed first and keep their date. `spreadMoves()` lists the open due
  dates that differ from the plan and `applySpread()` writes them, so My
  training and the dashboard agree with the calendar. **The seed is already
  spread at the monthly cadence** (`buildSeed` ends with `applySpread`). The
  cadence is a question for Passel (plan Question 12). `todaySchedules()` is
  the Today reading: one schedule per Activity Function and cycle.
- **People: `src/domain/people.ts`** (pure functions behind `/people`).
  `terminatePerson` (deactivate, keep every record, close what was open),
  `rehirePerson` (earlier records kept as history, training starts over in a new
  onboarding window), `transferPerson` (new group's trainings assigned; what is
  already on record carries over; open ones the new group does not need are
  closed; `transferPreview()` says so before it is made) and `addPerson`. A
  closed history row is `superseded` with a `closedReason`. Every change adds a
  `PersonEvent` (`state.personEvents`), marked as from Paylocity or by hand.
  `runSampleImport()` applies one staged weekly file through the same
  functions (labelled New service; it runs once per reset). The Today "Users"
  pages call the same functions for the Active flag and Rehire. **On the
  Modernized person page, Transfer, Deactivate and Rehire are offered only for
  people added by hand** (`source === "manual"`): the request says no roster
  changes are typed in for people in the Paylocity file.
- **In-person training: `src/domain/inPerson.ts`** (pure functions behind
  `/in-person`). `recordSession()` stores the attendance list; when the session
  counts as a published training, each attendee's assignment for it is
  completed (`completedVia: "inPerson"`, no attempts) or a completed record is
  added. A manager can check only `allReports()`; an admin, anyone active.
  **A completed assignment may therefore have no test attempt even when the
  training has an end test:** read attempts defensively. `trainerApprovals()` is
  the Today reading (Mark As Read with a Trainer, then one Approve / Deny per
  attendee).
- **SOPs and sign-off: `src/domain/sops.ts`** (pure functions behind `/sops`
  and `/sops/:id`, built in Chat F). A document keeps every version
  (`Sop.versions`; the last is current) and a `SignOff` names the version it
  was given for, so publishing a new version asks everyone again while earlier
  sign-offs stay on record. **Sign-off tasks are not stored:** a person has one
  when they are in the document's audience and have not signed its current
  version (`sopsToSign()` in `selectors.ts`, which Today's Activity Alerts also
  reads; keep the two in step). `publishSop()` adds the version and one
  `sopSignOff` alert per person; **only `canPublishSops()` (the designated SOP
  publisher flag) may publish, a role is not enough.** `versionSignOffs()` is
  "who signed which version", scoped to the viewer (publisher and admin:
  everyone; manager: their reports; employee: nobody). `SopVersion.changeSummary`
  is in both languages (a summary typed by a publisher is the same text in
  both). Screens: `src/screens/sops/` (`Sops.modern.tsx` library and publish
  form on `?action=publish`, `SopPage.tsx` sign-off page, history and report,
  `Sops.today.tsx` the three-step walk). The document itself is a labelled
  stand-in (`DocumentPreview`): no file is stored.
- **Audits: `src/domain/audits.ts`** (pure functions behind `/audits`, built in
  Chat J after the 2026-12-15 demo; admins only for now). An `AuditForm`
  (today: an Audit with its Standards) is done at a site against an
  `AuditTarget` (Next / Last Target Date); each time it is done an
  `AuditResult` is stored with its score ("Score: n/n": items passed over
  items evaluated; "Not evaluated" counts in neither). `completeAudit()` saves
  the result and moves the target dates on by the form's frequency, and is the
  one function both views call. `raiseAuditWorkOrder()` makes a live work
  order (WO Type "Corrective Action", `fromAudit`) from a failed item.
  **"From paper" is the same form as a grid with a Taken Date
  (`fromPaper: true`), labelled "Needs a decision"**: whether phones are
  allowed in the sow farms is plan Question 29. Form items are edited in
  place (`addAuditItem`, `setAuditItemText` one language at a time,
  `moveAuditItem`, `setAuditItemAutoFail`, `removeAuditItem`). Results over
  time: `auditScoreTrend`, `auditScoreBySite`, `repeatFails`. **The dashboard's
  audit tile and Today's Site Dashboard panel read these records**
  (`auditMonthlyAverage`, `siteAuditRows`). The seed is `src/domain/auditSeed.ts`
  (its own random sequence; real field names and option values, invented
  audits, items and scores). The answer model is Pass / Fail / Not evaluated on
  both sides; today's Dropdown / Radio / Text answer types are not rebuilt.
- **Rewards: `src/domain/rewards.ts`** (behind `/rewards` and the card on My
  training, Chat J). **Points are never stored:** `pointsFor()` works them out
  from the completion records of the calendar year (per completed training,
  plus a bonus for passing the end test at the first attempt and one for
  finishing `earlyDays` before the due date), so a change to
  `settings.rewards` applies to everyone at once and points start again on
  January 1. The admin edits the setup; a manager sees the same route without
  it, for their reports. The setup carries "Needs a decision" (what a level
  pays out is an HR and payroll rule).
- **Links keep the switches.** Never write `<Link to="/training">` in a screen:
  use `const to = useScreenTo()` and `to("/training")` (`src/demo/screenTo.ts`),
  including for `navigate(to(...))`. Read the switches with `useViewState()`.
- **Phone view (`src/demo/PhoneFrame.tsx`).** The same URL in a 390 px iframe
  with `embed=1`; the window and the frame keep each other's address in step by
  message. Inside the frame there is no demo bar, so never assume the `pt-12`
  offset: the shells handle it. On a real phone-sized window the frame is
  skipped. Test every screen at Laptop and Phone, on both sides.
- **Today side: `src/today/`.** `TodayShell` is the current chrome (purple bar,
  bell with two counts, user menu, side menu, "Current Site:" bar). Build Today
  screens from `TodayUi.tsx` (`TodayCard`, `todayTable` / `todayTh` / `todayTd`,
  `todayLink`, `todayButton`), inside the `[data-view="today"]` tokens in
  `index.css`. Today is English only and always light. Menus there do not use
  the shadcn dropdown (it renders outside the Today theme). Entries outside the
  prototype link to `/not-in-prototype?item=<name>`.
- **Modernized side: `src/modern/ModernShell.tsx`.** Purple sidebar at laptop
  width; top bar and bottom tab bar at phone width.
- **Data: `src/domain/`.** Types (`types.ts`), option lists with
  `// TBC: real option list` markers (`options.ts`), the deterministic seed
  dated from reset time (`seed.ts`), the store (`store.ts`) and pure selectors
  (`selectors.ts`, `groups.ts`). Screens import from `@/domain` only:
  `useDomain()` to read, `updateDomain(state => next)` to change (return a new
  object; never mutate), `useCurrentPerson()` for the persona. State is saved to
  localStorage and shared across tabs and the phone frame. **Bump
  `DEMO_STATE_VERSION` in `seed.ts` whenever the state shape or the seed
  changes**, or browsers keep the old data. "Past due" is derived from the due
  date and the real clock (`assignmentStatus()`), never stored. An assignment
  with `superseded: true` is history (a rehire, an earlier cycle).
- **Language: `src/i18n/index.ts`.** `const { t, lang } = useT()`; add strings to
  `STRINGS` in both languages (the Schedule, People and In-person strings live
  in `src/i18n/peopleStrings.ts`, the SOP strings in `src/i18n/sopStrings.ts`,
  and both are spread into it; `groupValueLabel()`
  names a group value in the current language). **Every Modernized screen is translated, for
  every role: no English text baked into a Modernized component** (labels,
  helpers, badges, empty states, aria-labels). Names stay as they are (people,
  sites, SOP document titles); job titles and categories go through
  `jobTitleLabel()` / `categoryLabel()`; seeded sentences shown on screen are
  stored in both languages (`L10n`). The demo bar stays English (it is the
  presenter's tool) and Today is English only. Training titles and descriptions
  carry both languages in the data (`title[lang]`).
- **Personas:** Employee (Marisol Vega, Spanish preference), Manager (Curtis
  Hale), Admin (Dana Whitfield), SOP publisher (Owen Brandt). All invented.
  Switching persona in the Demo menu also sets the language to that person's
  preference.

## Base quote and options (Chat I)

**By default the prototype shows only what the initial project quote covers.**
What the quote covers, and what is marked Later, is the project doc
`plan/delivery-backlog.md`. Nothing was deleted: everything outside the quote is
still in the code and comes back with one setting.

- **The setting:** Demo menu > "Show options outside the base quote". Off by
  default; kept in the URL as `options=on|off` (so the phone frame follows it)
  and remembered. Read it with `useOptions()` (`src/demo/useOptions.ts`); never
  read the URL parameter in a screen.
- **Gating an item:** wrap it in `<OptionOnly>` (`src/demo/OptionOnly.tsx`):
  nothing renders with the setting off, and with it on the item carries the
  short **Option** pill (`OptionLabel`, the fourth `ProtoLabel` kind). `block`
  puts the pill above a section; `bare` leaves the pill to the section's own
  heading. For a tab or a chip, add ` · Option` to its label instead. No
  sentence goes with the pill.
- **A new feature that is not in the backlog's initial project is an option:**
  gate it, do not ship it visible by default. **Three exceptions, asked for by
  Nate after the 2026-12-15 demo and shown by default:** Audits, the written
  end-test questions, and Rewards. They enter the initial project; the
  re-pricing is the backlog chat's (`plan/chat-j-handoff.md`).
- **Every flow must work end to end with the setting off.** Where a cut item
  carried a step, the base flow has its own path:
  - *Sign-in* is a simulated magic link for everyone (enter email, "check your
    inbox", open the link in the drawn email). The Demo menu's persona switch is
    the presenter's shortcut.
  - *Home* (all three role views) and *My team* are options. With the setting
    off `/` redirects on the Modernized side (`landingFor` in
    `src/demo/screens.ts`): an employee to My training, a manager or an admin to
    Dashboards. Today's Site Dashboard is untouched.
  - *Create a training:* no questions during the video in either mode. Switching
    the end test on writes three questions from the transcript (Chat J:
    `addSuggestedTestQuestions`, each marked `suggested` and labelled Simulated
    and New service until the author edits it); the author can edit, remove or
    add ("Add a question" opens on True / False). Options: Preview as an
    employee, Replace video, the step-by-step processing status.
  - *Work orders:* no approval. `createWorkOrder(..., { live: true,
    assignedToId })` makes the work order live when added, with today's
    Assigned To field on the form; a request left awaiting approval (the seed
    has three) reads as an ordinary Pending work order. Options: Approve, the
    step tracker, Plan my day with the biosecurity flags, the "Approval needed"
    alert.
  - *Dashboards:* the list is always "Not complete" in its own order. Options:
    pressing a figure to switch the list, search and sort, the monthly notice
    preview, the completion-by-group chart.
  - *Schedule:* the Training rules only (who is assigned, the onboarding window,
    certification period, auto-spread stated as a rule). Options: both
    calendars with Apply, the Onboarding tab.
  - *People:* the Imports tab carries "Run a sample import"; Transfer,
    Deactivate and Rehire are offered for everyone. Options: the last-import
    card, the change history on a person, calendar links, and the by-hand
    restriction for people in the Paylocity file.
  - *In-person:* adding attendees to a saved session is an option.
  - *SOPs:* a document opens as its PDF copy (Simulated). Options: the in-page
    Word / PowerPoint view (New service), "Your sign-offs" by version.
  - *Take a training:* the list of earlier test attempts is an option.
- **Theme:** light only on deployed builds (`forcedTheme` in `App.tsx`); the
  toggle shows on the dev server. Push stays, labelled "Needs a decision".

## Commands

`npm install`, `npm run dev` (http://localhost:8080), `npm run build`,
`npm run lint`. npm only. Files in this repo use CRLF line endings; keep them.
Inherited lint errors in `src/components/ui/` and `tailwind.config.ts` are not
fixed during the prototype; never run `npm audit fix --force`.

## Specs and definition of done

- **Read every issue spec in full before building or reporting on it.** Issue
  bodies are often long, multi-section requirement docs. Read the whole thing, end
  to end, every time. Do not skim, do not stop at the section that matches the
  current work item, and do not reconstruct a spec from memory or a sprint-plan
  summary. A full issue read = title + body + pinned screenshot + comments + tags;
  the comments carry decisions the body omits.
- **This is a prototype: deliver the prototype-appropriate scope in full, and log
  the rest.** Some specs are written at real-app fidelity and include things a
  clickable mock cannot honestly show: real backend/persistence, network loading /
  error-with-retry states, multi-user concurrency, time-based lifecycles (expiry
  timers, scheduled notifications). Those are legitimately deferred to the real
  product. But the **visible flow** - every form, screen, filter, state, and
  interaction the stakeholder would react to - is prototype scope and must be
  built completely. Never let a simplified or subset visible flow (a thinner form,
  a stubbed filter, a missing screen) pass as done under cover of "it's a
  prototype."
- **Delivery is complete only when the prototype scope is fully delivered AND the
  deferred items are named** (by section) as deferred. If any visible flow is
  partial, it is not done. When in doubt, under-claim.
- Cross-check the spec against the code and the tracker before writing any status
  report; a checkbox or a for-approval status is a hint, not proof of completion.

## Words on screen (Chat H)

Shorter always wins on the Modernized side. No helper paragraphs, no
explanatory panel open by default, one short subtitle at most under a page
title, plain labels, one primary (filled) button per screen. A question for the
client goes in the plan doc and the demo script, not on the screen. English and
Spanish are cut together.

## UI conventions

- **No spinners on number inputs.** Never show the native increment/decrement
  spinners on `<input type="number">`. Money, year, and quantity fields read
  cleaner without them. A global rule in `src/index.css` (`@layer base`,
  `input[type="number"]`) strips them app-wide; do not add per-input spinner
  styling back, and keep the global rule intact when touching `index.css`.
- **Decimal number inputs need `step="any"`.** Without it, native validation
  silently blocks form submit on values like `4.35` even though the button looks
  enabled.

## Design and motion

Hold new UI to a high, calm, trustworthy bar (prototypes are shown to real,
often non-technical users). Elegance comes from restraint and polish, not flash.
`src/pages/Home.tsx` shows the intended level of finish; match it. Concretely:

- **Purposeful motion, never decorative.** Add transitions to state changes and
  entrances, not everywhere. Favor high-impact moments: one well-orchestrated
  entrance with a short staggered cascade beats scattered micro-interactions.
  Keep durations quick (150-500ms) and easing soft (`ease-out`).
- **Always pair motion with a `motion-reduce:` fallback** (e.g.
  `motion-reduce:animate-none`, `motion-reduce:transition-none`). No exceptions.
- **Direction-aware where it clarifies flow.** In wizards/steppers, slide new
  content in from the side the user is heading toward (forward = from the right,
  back = from the left).
- **Tactile, restrained micro-interactions.** Buttons and selectable cards may
  lift slightly on hover (`hover:-translate-y-0.5` + a soft shadow), compress on
  press (`active:scale-[0.99]`), and nudge their arrow icon. Keep it subtle.
- **Keyboard-accessible by default.** Every custom/interactive control gets a
  visible focus ring (`focus-visible:ring-2 focus-visible:ring-brand/40` or
  similar). Use real `<button>`s, disable states honestly.
- **Use the full width; don't trap content in a narrow left column.** Flow related
  fields across the row and use multi-column layouts on `md`/`lg`. Cap only
  single-input or reading-width blocks (e.g. `max-w-2xl`), and balance long
  headings with `text-balance`.
- **Numeric alignment.** Use `tabular-nums` on money, years, and other figures.
- **Theme via tokens** (see below), never hardcoded hex. Enforced by ESLint.

## Component & theme compliance (reuse, don't rebuild)

**Reuse an existing anchor when one fits; when none does, build the new pattern as
a registered reusable component - don't hand-roll a one-off inline.** In order:

1. **Check the catalog below first.** Before you hand-roll a header, table, status
   pill, search box, back link, eyebrow, form field, stat tile, selectable card,
   or dialog, see whether an anchor already covers it. Prefer composing or
   extending it (a new prop, a `children` slot, a `className`) over forking it.
2. **No anchor fits? Build one.** A genuine new pattern is fine. Build it as a
   reusable component in `src/components/` held to the same bar (semantic tokens,
   `cn()`, a11y, a `motion-reduce:` fallback for any motion), then **register it by
   adding a one-line entry to this catalog** so it becomes the next anchor. Don't
   bury a reusable pattern inline in a page.

**Shared components (`src/components/`) - use these:**

- **`PageHeader`** - every page's title block. Props: `title` (ReactNode),
  `subtitle`, `actions`, `eyebrow`, `leading`. Don't hand-roll an `<h1>` header.
- **`SectionHeader`** - the uppercase "eyebrow" label above a group of fields.
- **`BackLink`** - the "Back to X" nav affordance (`to` for a route, `onClick`
  for history-back).
- **`SearchInput`** - the search box (leading icon + `type="search"`; controlled
  via `value` / `onChange` + `ariaLabel`).
- **`SortHeader` + `useSort`** - sortable table columns; they emit `aria-sort`.
- **`DataTable`** - data tables via a column config (`sort`, `selection`,
  `rowWrapper`, `footer`, scroll/stack modes). Don't hand-roll a `<table>`.
- **`StatusBadge` + `statusToneClass`** - every tinted status pill; the tone comes
  from the shared `StatusTone` union in `@/lib/status`.
- **`Field` / `ReadOnlyField`** - the form field grouping (label + control slot +
  help + error) and its read-only display twin. Don't hand-roll a
  label+input+error stack.
- **`EditableCard`** (+ `EditField`) - a card whose fields switch between a
  read-only summary and an explicit edit mode with Save/Cancel (draft committed on
  Save, not per keystroke).
- **`StatCard`** - the dashboard KPI tile (uppercase label, optional leading
  `icon`, large tabular figure, optional `helper`, staggered fade-in via `delay`).
- **`CollapsibleCard`** - a Card whose body collapses behind a clickable header
  (controlled via `open`/`onOpenChange`, or uncontrolled via `defaultOpen`).
- **`SelectTile`** - the interactive bordered-tile button shell behind every
  selectable / actionable card (hover-lift, focus ring, `active:scale`).
- **`EntityLink`** - the one inline cross-reference treatment: a subtle inline
  `<Link>` for when an object's subtext names another navigable object. `to` is
  nullable (renders plain text when absent). Pass `source` (a `NavSource` from
  `lib/navSource`) so the destination's back link points where you came from.
- **`RowLink` + `RowChevron`** - the one clickable-row treatment: a whole-row
  `<Link>` with the standard hover highlight, focus ring, and trailing chevron.
  The tokens live in `clickableRowInteraction`, which `DataTable`'s row-click
  styling also reuses.
- **`ConfirmDialog`** - every confirm / decline / delete modal: title,
  description, optional body `children`, `destructive`, `confirmDisabled`,
  `closeOnConfirm`. Don't hand-roll a `Dialog`/`AlertDialog` for a confirmation.
- **`PanelDialogHeader`** - the bordered header band for `p-0` "panel" dialogs.
- **`ViewTab`** - the segmented "Action needed / All" switch above a queue.
  **`FilterPill`** - a rounded-full toggle chip for a filter facet.
  **`AmountRangeFilter`** - the min/max `$` range inputs.
- **`EmptyState`** - the card empty-state (centered icon + optional title +
  message + optional action). For an empty *table*, use `DataTable`'s `empty`.
- **`MultiSelectList`** - the bordered, scrollable checkbox list for picking
  several options at once (controlled via `selected` + `onChange`, optional
  `searchable` + select-all/clear-all). On a translated screen pass
  `countLabel`, `selectAllLabel` and `clearAllLabel` (its built-in text is English).
- **`DatePicker`** - the general free-date / date-of-birth picker (Popover +
  Calendar). **`InfoTooltip`** - the inline help tooltip. **`MermaidBlock`** -
  render a Mermaid diagram from a string.
- **`FullScreenPage`** - the wrapper for a standalone (non-shell) full-screen
  page; owns the single `pt-12` DemoBanner offset (`center={false}` for
  top-aligned).
- **`PortalShell`** - the responsive portal layout (collapsible left sidebar / a
  mobile drawer) for a multi-section area; pass `navItems` + `identityBlock`.
- **`AppLogo`** - the brand slot: `mark="barnvista"` (default; light and dark
  files swapped by theme) or `mark="passel"`. `tone="onDark"` / `"onLight"` pins
  the file when the logo sits on a fixed surface (the purple bars). Never an `<img>` of a logo
  elsewhere. **`PaletteToggle`** - the internal palette preview (BarnVista /
  Mono), dev server only.
- **`SegmentedSwitch`** - a compact either-or switch (a row of buttons, one
  pressed): the demo bar's Today / Modernized, Laptop / Phone and EN / ES, and
  Home's tab switch. Controlled via `value` + `onChange`; `size="md"` for page use.
- **`MeterBar`** (+ `complianceTone`) - a thin meter for one percentage
  (progress, compliance by team or site), with a tone and an accessible label.
- **`FilterMenu`** - a filter as a pill that opens a checklist (the pill fills
  and shows a count when anything is picked). Controlled via `selected` +
  `onChange`; pass the checklist's text through `labels`, already translated.
  For a single on / off facet use `FilterPill`.
- **`PersonPicker`** - pick one person from a long list: a button showing the
  current pick that opens a searchable list (name plus a muted detail line).
  For a short list use `Select`.
- **`FigureTile`** - a headline figure that is also a control (large tabular
  number under an uppercase label, `pressed` + `onPress`): the dashboard's
  Assigned / Complete / Not complete. Leave `onPress` out and it is drawn as a
  plain tile of the same size (the base quote has no list switching). For a
  small KPI tile, `StatCard`.
- **`BarList`** - a ranked list of thin horizontal bars for one measure across
  several groups (completion by site, average score by person). Every row
  carries its label and figure in text; pass rows already sorted.
- **`StepTracker`** - a record's path through a few fixed steps, each with who
  and when (a work order's Requested, Approved, Pending / Open, Completed):
  a row at laptop width, a vertical list on a phone; steps are `done`,
  `current`, `blocked` or `todo`. Read-only.
- **`EmailPreview`** / **`TextPreview`** / **`PushPreview`**
  (`components/alerts/MessagePreviews.tsx`) - how one alert looks on each
  channel; the push is drawn on a phone lock screen. Drawings only: pass a
  `ProtoLabel` as the badge, and all text already translated.
- **`OptionOnly`** (`src/demo/OptionOnly.tsx`) + **`useOptions`** - the gate for
  anything outside the base quote (see "Base quote and options"): hidden with
  the scope setting off, shown with the "Option" pill with it on.
- **`ProtoLabel`** - the prototype's honesty labels as one short pill:
  `kind="newService"`, `"decision"` or `"simulated"` (see the fiction rule),
  plus `"option"` (`OptionLabel`) for an item outside the base quote.
  The explanation is the pill's tooltip; do not add a sentence beside it.
- **`TrainingPlayer`** (`components/training/`) - the simulated training video
  (D8): captions from the transcript over a poster panel, play / pause / back /
  start over, a scrubber that allows replay but blocks seeking past the furthest
  point watched, in-video questions at break points (wrong answer marked,
  explanation shown, correct answer required to continue; never scored) and the
  presenter's Demo speed. It keeps its own clock; the parent records through
  `onProgress` / `onAnswer` / `onEnded`. Reuse it for any preview of a training.
- **`QuestionCard`** (`components/training/`) - one training question (multiple
  choice, true / false, multi-select) as large choice buttons; controlled via
  `value` + `onChange`, with per-choice `marks` for right / wrong.
- **`QuestionEditor`** (`components/training/`) - the editor for one training
  question (type, prompt, answers with the correct ones marked, optional
  wrong-answer explanation), one language at a time with an English / Español
  switch; edits a local copy and returns a tidied question on Save. Used by
  Create a training for in-video questions and the end test.
- **`TodayPopup`** / **`TodayStepStrip`** (`today/TodayUi.tsx`) - Today side only:
  a pop-up drawn inside the Today theme, and the D12 step strip ("Step 2 of 3: ...",
  Back / Next) for a walk through several of today's screens. Steps are driven by
  `?step=` on the screen's own route.
- **`ModernShell`** / **`TodayShell`** - the two screen shells (see "How the
  pieces fit"); applied by `ViewLayout`, never by a screen.
- **`GatedLayout`** - the auth gate; mount app-wide context providers here around
  `<Outlet />`. **`DemoBanner`** - the demo bar (fixed top chrome): both switches, EN / ES,
  the Demo menu (personas, Reset demo data) and "What changed". Internal-only
  links are gated by `showInternalNav` from `@/lib/internalNav`. **`FeedbackWidget`** /
  **`FeedbackRoutes`** (from `@/features/feedback`) - the in-context issue tracker.
- Plus the shadcn kit in `src/components/ui/` (Card, Button, Dialog, Badge,
  Select, Checkbox, Input, ...).

**Theme via semantic tokens, never raw palette.** Use the CSS-variable tokens
(`brand`, `brand-accent`, `brand-lilac`, `gold`, `link`, `success`, `warning`,
`destructive`, `info`, `ai`, `muted`, `muted-foreground`, `border`,
`foreground`, ...) with `cn()`. **Never use a raw
Tailwind palette class** (`bg-red-500`, `text-blue-700`, `border-gray-200`, ...)
or a hardcoded hex in a component. An ESLint rule (`no-restricted-syntax` in
`eslint.config.js`) blocks palette classes at lint/CI - the backstop that keeps
drift from creeping back in no matter who or what wrote the code. `bg-black/x`,
`bg-white`, `text-white` and arbitrary values (`bg-[#…]`) are allowed (scrims,
contrast rings). For a genuine exception, add
`// eslint-disable-next-line no-restricted-syntax` with a one-line reason (the one
shipped exception is Mermaid diagram init).
