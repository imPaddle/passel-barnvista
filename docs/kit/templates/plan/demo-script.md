# <Portal> Prototype – Demo Script (<date>)

_Presenter notes. Written after a full run-through of steps 1–N on a production build (<N/N> checks). Live site: <url>. Run the pre-demo checklist first._

## Before you start (2 minutes)
- **Reset demo data** in the presenting browser (Demo menu → Reset demo data…). Again after any rehearsal of one-way steps.
- Chrome, **≥1440 px at 100%** (or 1280 px at 90%). Light mode. One tab.
- Every sign-in email is under **Demo accounts** on the sign-in page; the **Demo** menu switches persona in one click if the magic link gets in the way.

| Persona | Email | Used in |
|---|---|---|
| <name, role, location attributes> | `<email>` | Steps … |

**The story in one line:** "<You told us X is the priority and Y needs a developer ticket today. This is what it looks like when you run it yourselves.>"

---

## Step 1 – <title>
**Click:** <exact path>
**Say:** "<talk track tied to what they said on the call>"
**What could go wrong / recover:** <…>

## Step 2 – …

## Step N – Close: <one engine, many fronts>
**Click:** <…> **Say:** "<…>" → go to Out of scope / what's next.

---

## 2-minute version
1. (20 s) <…>
2. (25 s) <…>
…

## Out of scope / what's next
**Say plainly this is a clickable prototype** on invented data in the browser; <which words are real, which are made up>.
- **Real integrations (the build):** <…>
- **Data migration:** <…>
- **Notifications:** <…>
- **Other fronts / tenants:** <…>
- **SSO and real sign-in:** <…>
- **Not built yet (stretch):** <…>
**Ask for next steps:** the Questions list in the plan doc, who gets feedback-tracker logins, a follow-up to scope the build.

## Time-of-day notes
- <countdowns / schedules / weekday effects>
- <seed is relative to reset>

---

## Pre-demo checklist
**Day before**
- [ ] Latest code is live (Netlify → Deploys → top is Published with the last commit; else Trigger deploy)
- [ ] Supabase not paused (Restore project if needed; sign in on the live site to prove it)
- [ ] Private vs public decided (check in incognito); record in decision log
- [ ] Test issues closed in `/feedback`
- [ ] Every sign-in tested on the live site (not localhost), incl. the expired-link state
- [ ] Rehearse full + 2-minute version; open one CSV export in Excel
- [ ] Reset demo data afterwards
- [ ] Browser/zoom/light mode/one tab/notifications off
- [ ] Offline fallback: `git pull`, `npm install`, `npm run dev` → localhost works in demo mode

**Morning of**
- [ ] Supabase still not paused
- [ ] Open live site in the presenting browser, hard refresh (Ctrl+Shift+R)
- [ ] Reset demo data in that browser; don't rehearse one-way steps after
- [ ] Sign out; end on the launcher or first sign-in page
- [ ] Check the clock against the time-of-day notes
- [ ] Script open on a second screen or phone
