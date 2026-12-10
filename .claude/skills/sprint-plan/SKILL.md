---
name: sprint-plan
description: Turn feedback issues into a per-sprint implementation plan (a "sprint plan"). By default it queues the sprint straight from the feedback database (every issue with in_review status), so no export is needed; it can also take a provided export zip or issues.md. Use when the user wants to convert prototype feedback issues into a sprint plan for building the requested updates, and wants any missing resources (designs, copy, specs, data, decisions) called out before work starts. Triggers on phrases like "write a sprint plan for these issues", "write a PRD for these issues" (PRD is an accepted synonym here), "plan the sprint", "queue up the sprint", "turn this feedback into a spec", "what do we need to implement these", or when handed an issues export and asked to plan the work.
---

# Sprint plan generator

Convert a set of feedback issues into a single implementation-ready sprint plan,
grouped by the change it implies, sequenced in the order the work has to be built
(issues often build on each other), and surfacing every resource that is missing
before an engineer could build it. Optimize for "an engineer could pick this up
and start," not for prose.

## Weekly cadence and folder system

This project runs a weekly review loop with your stakeholders, and
the sprint plan is the output of each cycle. Full detail in
[docs/sprints/README.md](../../../docs/sprints/README.md); the short version:

- A cycle is anchored on the **Thursday review** call, where the team walks
  through the stakeholders' tracker comments to confirm what changes.
- Work is built Fri to the next Tue; **Tuesday** is the show-and-tell demo.
- Then the stakeholders comments again in the tracker, up to the next Thursday review.

Each cycle lives in `docs/sprints/<review-date>/` (named for the review date,
normally a Thursday):

```
docs/sprints/<review-date>/
  issues-export/        issues.md + screenshots/   (audit snapshot the skill writes from the step-1 DB query)
  transcripts/          thursday-review.md, tuesday-showtell.md
  sprint-plan-<review-date>.md    the sprint plan this skill writes (canonical)
  sprint-plan-<review-date>.html  rendered from the .md for sharing (see step 9)
```

When invoked for a cycle, pull the issues live from the feedback database
(see step 1), read the transcript from that folder if present, and write
`sprint-plan-<review-date>.md` into the same folder (the date in the filename lets
the sprint plan self-identify outside its folder). If the user names a cycle date or
hands you a folder, use it; otherwise ask which cycle, or default to the newest.

## 1. Gather the issues

**Default: query the feedback database for every issue with `in_review` status
and queue those as the sprint scope. No export needed.** `in_review` is the
signal that an issue has been accepted into the current cycle, so pulling that
set *is* the intake step. Query the `feedback` schema in Supabase via the
supabase MCP `execute_sql` (the app's `useIssues`/`useIssue` hooks are the field
reference). Key tables: `issues` (`display_key`, `title`, `body`, `status`,
`severity`, `context` jsonb, `author_id`, `assignee_id`, timestamps),
`comments`, `tags`, `issue_tags`, `profiles`, `projects`. The app page lives at
`context->>'route'`; persona at `context->>'persona'`; the screenshot at
`context->'pin'->>'screenshot_url'`.

Valid statuses are `open`, `in_review`, `for_approval`, `resolved`, `wont_fix`.
Filter to `in_review` only; widen (e.g. add `open`) *only* if the user asks.

**Two queries, not one - the comment thread is required intake, not a nicety.**
A large share of the decisive information lives in `feedback.comments`, not the
issue body: a resolved decision ("rollup metrics = admin role only"), a
cross-link to another issue ("consolidate on the dashboard row style - see the
other note"), scoped direction ("make it work the same for retailers and growers,
shared components"), or shipped/partial status ("retailer half shipped, grower
half held on the disclosure call"). Titles are often terse and deictic ("make
this full width", "these rows") - the body and comments are what resolve them. An
issue read without its comments will mis-scope the work. Also read the pinned
screenshot at `context->'pin'->>'screenshot_url'` - it often carries detail the
text omits.

Issues:

```sql
select i.id, i.display_key, i.title, i.body, i.status, i.severity,
       i.context->>'route'                 as route,
       i.context->>'persona'               as persona,
       i.context->'pin'->>'screenshot_url' as screenshot_url,
       i.created_at, i.updated_at
from feedback.issues i
where i.status = 'in_review'
order by i.severity desc, i.created_at;
```

Comment thread for that same set (run every cycle - join `comments` by issue id,
oldest first so the decision trail reads in order):

```sql
select i.display_key, c.body, c.created_at, c.author_id
from feedback.comments c
join feedback.issues i on i.id = c.issue_id
where i.status = 'in_review'
order by i.number, c.created_at;
```

Pull tags too when they carry routing/module signal (join `issue_tags` → `tags`).

**Status field vs. comment claim.** The `status` column is the source of truth
for the `in_review` filter, but a comment may claim a move the row never got
("moving to for approval for the retailer half") while `status` still reads
`in_review`. Keep the row in scope (it *is* still `in_review`), fold the comment's
substance into the work item, and raise the discrepancy as an **Open question** so
the status gets reconciled - a status label is a hint, not proof of completion.

**Optional overrides**, only when the user hands them over or explicitly asks:

- **Export zip / `issues.md`** (from the feedback portal Export button): the
  Markdown holds title, status, severity, author, assignee, tags, route,
  persona, viewport, build, description, and the comment thread per issue;
  `screenshots/<KEY>.<ext>` holds the pinned screenshot for each. If a cycle
  folder has one at `docs/sprints/<review-date>/issues-export/`, you may read it,
  but the live DB query above is the source of truth.
- **A different filter** (status, severity, tag, or page/route): apply it in the
  `where` clause. The portal can also filter by page, so if the user has a route
  in mind, scope to `context->>'route'`.

Confirm the project only if it is ambiguous which one to query.

### Write the audit snapshot (required)

A live query leaves no trail, so materialize what you pulled into the cycle's
`issues-export/` folder before moving on. This keeps every cycle self-contained
and auditable, exactly like the old portal exports. Write two things into
`docs/sprints/<review-date>/issues-export/`:

- **`issues.md`** - one section per issue, matching the portal export format
  (`## <KEY>: <title>`, then a bullet list of Status / Severity / Author /
  Assignee / Tags / Route / Persona / Created / Updated, a `### Description`
  from `body`, the comment thread if any, and an inline
  `![Screenshot of <KEY>](screenshots/<KEY>.<ext>)`). Lead the file with a
  short **provenance header**: it is a DB snapshot (not a portal export), the
  project queried, the date, and the exact filter used
  (`status = 'in_review'`). See
  [2026-07-09/issues-export/issues.md](../../../docs/sprints/2026-07-09/issues-export/issues.md)
  for the header style.
- **`screenshots/<KEY>.<ext>`** - fetch each issue's
  `context->'pin'->>'screenshot_url'` and save it under the issue's
  `display_key`, keeping the source extension. If a URL cannot be fetched (auth,
  404), note that inline in `issues.md` and keep the URL so it can be chased
  later; do not silently drop it.

The snapshot is a point-in-time record; do not rewrite prior cycles' snapshots.
Regenerate the current cycle's snapshot if you re-query before the plan is
approved.

### Flag each incoming issue for prototype vs. real-product fit (required)

Issues are written by whoever files them, and some arrive at real-app fidelity —
specifying backend/persistence, loading / error-with-retry states, multi-user
concurrency, or time-based lifecycles (expiry timers, scheduled notifications)
that a clickable mock cannot honestly show. **This project is a prototype**, so
as you read each incoming issue, tag it in the audit snapshot with one of:

- **Prototype-ready** — scoped to a mock: a screen, flow, filter, state, or copy
  change. Build in full.
- **Over-specified for prod** — real-app fidelity; carries requirements beyond a
  mock. Note *which parts are the visible flow* (prototype scope) versus the
  *real-product tail* (backend/async/time/concurrency) so step 6 can split them.
- **Has a real-product tail** — mostly prototype-fine with a small clearly
  deferred slice.

Surface the over-specified issues prominently in the plan (not buried), so the
team knows "done" for those means the visible flow, with the real-product tail
logged and deferred — not the whole production spec. When a spec is
over-specified, say so and name the deferred parts; do not silently drop them and
do not let them force a thinner visible flow.

## 2. Incorporate the review transcript

If the cycle has a transcript (`transcripts/thursday-review.md`), read it: it
carries the team's verbal decisions and clarifications that are not in the issue
text. The catch is the call rarely names the issue number out loud, so map each
segment of discussion back to an issue `display_key` by inference:

- Match on the **screen/route** shared, the **field or section** named (e.g.
  "year began farming", "the state dropdown", "the third checkbox"), and topic
  keywords.
- Use **walk order**: reviews tend to move screen by screen, so a run of
  comments usually tracks the issues on that screen in sequence.
- The author and timestamp of any matching tracker comment is a strong signal.

Fold each mapped decision into the relevant work item (it often resolves an Open
question or a missing-resource gap, e.g. "brand is Meristem", "warn-only, not a
block"). Where a mapping is uncertain, do not silently guess: attribute it with
low confidence and raise it as an **Open question** in the sprint plan so it gets
confirmed at the next review. If there is no transcript, skip this step and rely
on the issue text and comment threads.

## 3. Carry forward from the prior cycle

Unfinished work must not vanish between cycles. Before clustering, load the most
recent prior sprint plan (`docs/sprints/<prev-date>/sprint-plan-<prev-date>.md`) and reconcile:

- **Carryover (spillover):** any work item not marked `[x]` shipped in the prior
  Build status carries into this cycle. Keep its prior decisions, acceptance
  criteria, and status (do not re-derive from scratch). The underlying issue is
  still `in_review` in the tracker so it comes back in the step-1 query on its
  own; your job is to preserve the *plan* around it, not just the raw issue.
- **Backlog / deferred:** the prior sprint plan's "Decided NOT to do / deferred" items do
  NOT come back in the export (they were marked wont_fix/deferred), so they only
  survive if you carry them. Bring that section forward verbatim until each item
  is actioned or explicitly killed. "Deferred" must not silently become "forgotten".
- **Shipped:** items marked shipped (verify against git/tracker if unsure) drop
  out - note them once under what shipped last cycle, then leave them behind.

If there is no prior sprint plan (first cycle), skip this step.

## 4. Cluster issues into work items

Raw issues are noisy and overlapping. Group them into the smallest set of
coherent **work items** before writing requirements:

- Group by the same screen/route + same root cause, or by the same underlying
  feature regardless of where it surfaces.
- Collapse duplicates; note the duplicate `display_key`s so nothing is lost.
- Keep each issue's `display_key` as a traceability link on its work item.
- Give each work item a rough priority by impact: severity, how many issues roll
  up into it, and whether it blocks a core flow. This is the *importance* order;
  the *build* order is worked out next (step 5), because the two often differ.

## 5. Sequence the work items by dependency

Importance order (step 4) is not build order. Issues build on each other: one
work item introduces a component, flow, rename, or data shape that others reuse
("reuse the X flow", stacked changes on one screen), and a dependent started
before its foundation exists is wasted work. So give each work item a
**Depends on / unblocks** line, then record an explicit **build order** in the
plan's Sequencing section: foundations first, noting which items form a hard
chain vs. can build in parallel, and a **demo slice** (the self-contained subset
that is Tuesday-ready) if the batch exceeds one cycle. Any prerequisite not in
this cycle (backlog, or owed by the stakeholders) is a blocker, so also list it in Missing
resources.

## 6. Inspect the codebase before specifying

A sprint plan that contradicts the code is worse than none. For each work item, look at
the actual route/component named in `context.route` and the surrounding code so
requirements match what exists. Note the files an engineer will touch. If an
issue's intent is ambiguous, say so in **Open questions** rather than guessing.

### Scope each work item to prototype fidelity

Some issue specs are written at real-app fidelity and ask for things a clickable
mock cannot honestly show — real backend/persistence, network loading /
error-with-retry states, multi-user concurrency, and time-based lifecycles
(expiry timers, scheduled notifications). **This project is a prototype.** For
each work item, split the spec into:

- **Prototype scope (build this cycle):** every visible flow — forms, screens,
  filters, states, and interactions the client reacts to. This is what "done"
  measures against.
- **Real-product / deferred (log, don't build):** the backend/async/time/
  concurrency items above. List them under the work item (or Non-goals) so they
  are on record and not mistaken for gaps at review.

Do not silently drop the deferred items, and do not let a real-fidelity spec push
a simplified visible flow — the visible flow is prototype scope and is built in
full. When a spec is over-specified for a real app, say so in the plan.

## 7. Write the sprint plan

Use [sprint-plan-template.md](sprint-plan-template.md) as the structure. One sprint plan document
covering all the work items in scope; each work item is a section. Rules:

- Every requirement is testable. Prefer "Given/When/Then" acceptance criteria.
- Reference issues by `display_key` and pages by route.
- Embed or link the relevant screenshot for any visual change.
- Keep scope honest: list explicit **non-goals** so the change does not sprawl.
- Size each work item (S/M/L) so it can be sequenced.
- Set a **Status** line (Draft / Approved / In build / Demoed / Closed) and a
  **Build status** checklist of the work items, so an archived sprint plan shows what
  actually shipped. Add the cycle to the index table in
  [docs/sprints/README.md](../../../docs/sprints/README.md).
- sprint plans are **per-cycle and carry forward**: a new cycle's sprint plan starts from the
  prior cycle's unfinished work items (with their status) plus the new feedback,
  so each sprint plan is a self-contained, dated snapshot rather than one rolling doc.

## 8. Call out missing resources (required)

This is the point of the skill, so never skip it. For each work item AND once
globally, list what is NOT in hand and would block or slow implementation. Walk
this checklist and only list the gaps that actually apply:

- **Design**: no mockup/redline for a visual change; ambiguous layout, states
  (empty/loading/error), or responsive behavior.
- **Copy / content**: missing labels, microcopy, error messages, email/notification
  text, legal/disclosure wording.
- **Assets**: icons, images, logos, brand tokens not in the repo.
- **Data / API**: undefined endpoint, schema/migration needed, unknown data
  source, validation rules, or third-party integration details.
- **Access / infra**: credentials, environment, feature-flag, or service access
  the implementer would need.
- **Decisions**: product/business choices not yet made (which the sprint plan cannot
  invent), e.g. which persona is authoritative, acceptance thresholds, scope
  cuts.
- **Reproduction / detail**: issue lacks steps, the screenshot is missing, or
  the expected behavior is unstated.

For each gap, name **who** likely owns it (design, product, eng, content) so it
can be chased down.

## 9. Output

Always write **two files**: the canonical Markdown and a rendered HTML version of
the same content. Markdown is the source of truth; the HTML is a render for
sharing and printing, never a second copy to edit.

- **Markdown (canonical, committed record):** for a cycle, write to
  `docs/sprints/<review-date>/sprint-plan-<review-date>.md`. Outside a cycle,
  default to `docs/prd/<topic>-<YYYY-MM-DD>.md` (create the folder if needed), or
  wherever the user asks. Confirm the path if unsure. Also confirm the step-1
  audit snapshot (`issues-export/issues.md` + `screenshots/`) was written
  alongside it.
- **HTML (shareable render):** the same path with a `.html` extension, e.g.
  `docs/sprints/<review-date>/sprint-plan-<review-date>.html`. Generate it by
  running the bundled renderer, never by hand:

  ```bash
  node .claude/skills/sprint-plan/render-html.mjs docs/sprints/<review-date>/sprint-plan-<review-date>.md
  ```

  It writes `<same-name>.html` beside the input (pass an explicit second argument
  to override). The output is self-contained (inline `<style>`, no external
  assets) in the the project house style, matching the `status-report` skill's
  HTML: brand-color accents, a readable max-width column, styled tables that
  scroll rather than pushing the page sideways, callouts for `>` blockquotes,
  build-status checklists rendered as box glyphs across all four states
  (`[ ]` `[~]` `[x]` `[-]`), and a `@media print` block.

**Re-render whenever the Markdown changes.** Any edit to the plan, including a
mid-review correction or a Build-status tick, means re-running the command above
in the same pass. The two files drifting is the failure mode this exists to
prevent, so treat a stale `.html` as a bug. The renderer is deterministic and
cheap, so re-run it rather than hand-patching the HTML.

If `marked` is ever missing from `node_modules`, install it (`npm i -D marked`)
rather than falling back to writing HTML by hand.

- Verify the render before reporting done: open the `.html` and confirm the
  checklists, tables, and headings survived, rather than assuming they did.
- Lead the chat reply with a short summary: number of issues in, number of work
  items out, and the top missing resources blocking the work.
- Do not start implementing. This skill produces the plan; building is a
  separate, explicit step.
