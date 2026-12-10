---
name: status-report
description: Generate a status report for a sprint by reconciling the sprint plan against what actually shipped (git history + the issue tracker), not just the checklist. Use to prep the Tuesday show-and-tell or to write a stakeholder-facing update: what shipped, what's in progress, what's blocked on the stakeholders, what's deferred, and what carries into next sprint. Triggers on phrases like "status report", "what shipped this sprint", "prep the show and tell", "where are we on the sprint", "write an update for the stakeholders", or "sprint status".
---

# Sprint status report

Produce the "report out" half of the weekly loop (the intake half is the
`sprint-plan` skill). The job is to say where the sprint actually stands by
reconciling the **plan** against **reality**, then write a report for either the
internal demo or the stakeholders. Be honest about drift: the plan's checklist is a hint, not
the truth.

## 1. Pick the sprint and read the plan

Default to the newest `docs/sprints/<date>/`, or the one the user names. Read its
sprint plan (`sprint-plan-<date>.md`): the **Status** line, the **Build status**
checklist, the work items (with their issue keys and likely files), the
**missing-resources** table, and the **Decided NOT to do / deferred** section.

## 2. Establish ground truth (do not trust the checklist alone)

Cross-check the plan against two real signals and note any mismatch:

- **Git** - what actually landed since the sprint started. Run
  `git log --since=<sprint review date> --oneline` (and inspect changed paths).
  Map commits to work items by the files each work item named and by any WI / FP
  references in commit messages. A work item with no matching commit is not
  shipped, whatever the checkbox says.
- **Tracker** - issue statuses in the `feedback` schema (via the supabase MCP
  `execute_sql`, or a fresh export). `resolved` = shipped, `in_review` = in
  progress, `open` = not started. Reconcile against the Build status and flag
  divergence (e.g. checkbox says shipped but issue is still `in_review`, or code
  landed but the issue was never resolved -> hygiene gap to fix).

When git/tracker and the checklist disagree, **git/tracker win**; call out the
drift so the plan can be corrected (see step 5).

## 3. Assemble the report

Group the work into these buckets (use [status-template.md](status-template.md)):

- **Shipped this sprint** - confirmed by git/tracker. For demo prep, note what to
  show for each.
- **In progress / next** - started but not done; what's left.
- **Blocked / waiting on the stakeholders** - the still-open rows from the plan's
  missing-resources table, with owners. This doubles as the "what we need from
  you" ask list.
- **Deferred / backlog** - carried from the plan's deferred section.
- **New since the review** - issues filed after the sprint started, not yet
  triaged.
- **Carryover into next sprint** - unfinished work items that roll forward (these
  become inputs to the next `sprint-plan` run).

## 4. Choose the audience flavor

Infer from the request, or ask if unclear:

- **Internal demo prep** (default) - terse, build-focused, "what to show
  Tuesday." Keep WI / FP / file references.
- **the stakeholders / stakeholder update** - plain language, outcomes and asks, no jargon, no
  file paths or WI numbers. Lead with what shipped and what you need from them.

If asked for both, write both (one file each).

## 5. Offer to sync the sprint plan

Where git/tracker proves a work item shipped or moved, offer to update the sprint
plan's **Build status** checkboxes (`[x]` shipped, `[~]` in progress) and its
**Status** line to match. Do not silently rewrite the plan - propose the change,
apply on confirmation. Flag any tracker-hygiene fixes (issues that should be
marked `resolved`) so the next export and carryover stay honest.

## 6. Output

Write **two files per audience flavor** into the sprint folder: a canonical
Markdown report and a rendered HTML version of the same content. Write the
Markdown first, then render the HTML from it so the two never drift. Default to
both; if the user asks for only one, honor that.

- **Markdown (canonical, committed record):**
  `docs/sprints/<date>/status-<date>.md` (internal) and/or
  `docs/sprints/<date>/status-<date>-external.md` (external). Follow
  [status-template.md](status-template.md) for the section structure. This is the
  diff-friendly source of truth and what feeds carryover into the next cycle.
- **HTML (shareable render):** `docs/sprints/<date>/status-<date>.html` and/or
  `docs/sprints/<date>/status-<date>-external.html` - the same content, rendered as a
  self-contained, styled document (inline `<style>`, no external assets): a
  readable max-width column, a brand-color accent, styled tables, muted callouts
  for the `>` notes, and a `@media print` block so it prints/shares cleanly. Keep
  it single-file so it opens straight from the repo. The internal HTML may tag the
  "Blocking?" column (Yes / Soft / No).

- Lead the chat reply with a 2-3 line summary: shipped count, top blocker(s) on
  the stakeholders, and what carries forward.
- Do not change code. This skill reports; building is the `sprint-plan` -> build
  loop.
