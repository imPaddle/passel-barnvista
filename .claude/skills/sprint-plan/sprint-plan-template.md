# Sprint plan: <topic>

- **Date:** <YYYY-MM-DD>
- **Source:** <export filename / DB query + filters>
- **Issues in scope:** <count> (<list of display_keys>)
- **Pages affected:** <routes>
- **Status:** <Draft | Approved | In build | Demoed | Closed> - <one-line note>

## Summary

<2-4 sentences: what changes, for whom, and why. Tie back to the feedback.>

## Build status

> Update as work lands. Legend: `[ ]` planned, `[~]` in progress, `[x]` shipped, `[-]` deferred.

- [ ] WI-1 <title>
- [ ] WI-2 <title>

## Goals

- <measurable outcome>

## Non-goals

- <explicitly out of scope, to stop the change from sprawling>

---

## Work items

> One section per clustered work item. Repeat the block below.

### WI-1: <short title> (<S | M | L>)

- **Rolls up issues:** <KEY, KEY, ...>
- **Page(s) / route(s):** <routes>
- **Likely files:** <paths in this repo an engineer will touch>
- **Depends on / unblocks:** <WI-# it must follow (and why) · WI-#(s) it unblocks; "none / independent" if it stands alone>

**Problem**
<what's wrong today, from the issue(s) and screenshots>

**Proposed change**
<what it should do instead>

**Screenshot(s)**
<embed/link screenshots/<KEY>.<ext> for visual issues>

**Acceptance criteria**
- Given <context>, when <action>, then <result>.

**Missing resources**
- [ ] <gap> (owner: <design | product | eng | content>)

**Open questions**
- <ambiguity that needs an answer before/while building>

---

## Missing resources (consolidated)

> Everything from the work items, deduped, so it can be chased in one pass.

| Resource | Needed for | Owner | Blocking? |
|----------|-----------|-------|-----------|
| <gap>    | WI-#      | <who> | yes/no    |

## Sequencing

**Build order** (dependency-ordered, not importance-ordered):

1. WI-# <title>, depends on: <none / WI-#> · unblocks: <WI-#(s)>
2. WI-# <title>, depends on: <WI-#> · unblocks: <WI-#(s)>

- **Parallelizable:** <work items with no dependency on each other>
- **Demo slice (Tuesday-ready):** <self-contained subset to build first if the batch exceeds one cycle>
- **External / cross-cycle blockers:** <prerequisites not in this cycle; also in Missing resources>
