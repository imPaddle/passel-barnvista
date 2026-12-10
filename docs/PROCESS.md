# Delivery process

How to turn stakeholder feedback into shipped prototype updates each week. This
is the loop the `sprint-plan` and `status-report` skills are built around; adapt
the cadence to your team.

## The weekly loop

```
Tuesday          Wed - Thu            Thursday           Fri - Mon         Tuesday
show & tell  ->  stakeholders    ->   review call   ->   build        ->  show & tell
(demo what       comment in the       walk the           the agreed        (next cycle)
 shipped)        issue tracker        comments,          fixes from
                                      decide fix/no       the sprint plan
                                      -> write the sprint plan
```

| Day | What happens |
|-----|--------------|
| **Tuesday** | Demo what shipped. Stakeholders start leaving feedback in the issue tracker. |
| **Wed - Thu** | Stakeholders file issues / comment on existing ones in the tracker. |
| **Thursday** | Review call: walk the comments together, make a fix / defer / drop call on each. This starts a cycle. |
| **Fri - Mon** | Build the agreed fixes from that cycle's sprint plan. |
| **next Tuesday** | Demo again. Repeat. |

## Who does what

- **Stakeholders**: file and comment on issues in the tracker; make product calls
  on the review call; supply the resources the sprint plan flags as missing (copy,
  data, documents, decisions, reference material, access).
- **Build side**: run the review, write the sprint plan, build the fixes, demo.

## Where everything lives

One folder per cycle, named for the review date:

```
docs/sprints/<review-date>/
  issues-export/        issues.md + screenshots/   (tracker snapshot at review time)
  transcripts/          the review and show-and-tell call transcripts
  sprint-plan-<review-date>.md  the sprint plan that drives the build
  status-<review-date>.md       the status report at the end of the sprint
```

Each cycle folder is a permanent, dated record. `docs/sprints/README.md` holds
the cycle index and the full convention.

## Two skills, two halves of the loop

- **Intake** - the **`sprint-plan`** skill turns the tracker's accepted issues
  (plus the review transcript) into the sprint plan. It clusters issues into work
  items grounded in the real code, writes testable acceptance criteria, carries
  forward unfinished work from the prior sprint, and **calls out every missing
  resource** (design, copy, data, decisions) with an owner.
- **Report out** - the **`status-report`** skill reconciles the sprint plan
  against what actually shipped (**git history + the issue tracker**, not just the
  checklist) and writes the show-and-tell prep and/or the stakeholder update:
  shipped, in progress, blocked, deferred, and carryover.

## Sprint plan lifecycle

Each sprint plan carries a **Status** (`Draft -> Approved -> In build -> Demoed ->
Closed`) and a **Build status** checklist of its work items. Plans are
**per-cycle and carry forward**: a new cycle's plan starts from the prior cycle's
unfinished work plus the new feedback, so every plan is a self-contained, dated
snapshot and the chain of folders is the archive.

## Carrying work across weeks

Nothing in flight should fall through the cracks between cycles:

- **Tracker (the backlog).** Anything not finished stays `open` or `in_review`
  and reappears in the next cycle's intake. When a work item ships, mark its
  issues `resolved`; keep in-progress work `in_review`; tag deferred-but-revisit
  items `deferred` so they stay findable.
- **Sprint plan (the plan).** The `sprint-plan` skill reads the prior plan and
  carries forward carryover work items (with their decisions and status) and the
  deferred backlog (verbatim, until each item is actioned or explicitly killed),
  so "deferred" never silently becomes "forgotten".

In short: the tracker carries the **issues**, the sprint plan carries the
**decisions and the deferred backlog**.
