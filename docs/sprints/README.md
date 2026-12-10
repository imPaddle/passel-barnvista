# Sprints

This folder tracks the weekly feedback loop with your stakeholders: the call
transcripts, the issue-tracker output, and the sprint plan built from each cycle.
See [../PROCESS.md](../PROCESS.md) for the loop itself.

## Cycles

Newest first. Status mirrors each sprint plan's own Status line. (Empty until your
first cycle; add a row per cycle.)

| Cycle | Review | Sprint plan | Demo | Status |
|-------|--------|-------------|------|--------|
| _(none yet)_ | | | | |

## The cadence

A cycle runs **Thursday to Thursday**, anchored on the Thursday review call:

| When | What happens | Artifact |
|------|--------------|----------|
| **Thursday (review)** | Stakeholders have left comments in the issue tracker. The team walks through them on the call to confirm what needs to change. This starts the cycle. | `transcripts/thursday-review.md`, fresh `issues-export/`, new `sprint-plan-<review-date>.md` |
| **Fri to following Tue** | Build the updates from the sprint plan. | (code) |
| **Tuesday (show and tell)** | Demo what shipped. | `transcripts/tuesday-showtell.md` |
| **Tue to Thu** | Stakeholders leave the next round of comments in the tracker. | (tracker) |
| next **Thursday** | Next review. New cycle folder. | next cycle |

A review is: **(issues with stakeholder comments) + (transcript of the verbal
discussion) -> sprint plan**.

## Folder convention

One folder per cycle, named for the **review date** (normally a Thursday;
`YYYY-MM-DD`):

```
docs/sprints/
  README.md
  2026-01-15/                  # review date
    issues-export/             # tracker output captured at review time
      issues.md
      screenshots/
    transcripts/
      thursday-review.md       # the walk-through call
      tuesday-showtell.md      # the demo call (added mid-cycle)
    sprint-plan-2026-01-15.md          # the sprint plan that drives this cycle's build
    sprint-plan-2026-01-15.html        # rendered from the .md for sharing / printing
    status-2026-01-15.md               # the status report at the end of the sprint
    status-2026-01-15.html             # rendered from the .md
```

Both the sprint plan and the status report ship as a **`.md` plus a rendered
`.html`**. The Markdown is canonical; the HTML is generated from it (never edited
by hand) so the two cannot drift:

```bash
node .claude/skills/sprint-plan/render-html.mjs docs/sprints/<date>/sprint-plan-<date>.md
```

The sprint plan filename carries the review date so it self-identifies if it is
shared outside its folder.

## How to run a cycle

After a Thursday review, generate the sprint plan with the **`sprint-plan`** skill
(`.claude/skills/sprint-plan/`). It reads the issues (and the review transcript if
present), maps the discussion back to issue keys, folds the team's decisions into
the work items, and writes `sprint-plan-<review-date>.md`. Invoke it with
`/sprint-plan` and point it at the cycle folder.

At the end of the sprint (before the Tuesday show-and-tell), run the
**`status-report`** skill (`.claude/skills/status-report/`). It reconciles the
sprint plan against what actually shipped (git history + the issue tracker) and
writes `status-<review-date>.md`. Invoke it with `/status-report`.

## What to commit

- **Always commit:** this README, transcripts, and the sprint plan history (the
  record of what was decided and why).
- **Screenshots are binary** (~2 MB per export). Committing them keeps a full
  record but grows the repo; if that becomes a concern, store exports outside git
  and keep only `issues.md` here. Decide per your tolerance.
