# Clickable Prototype Playbook

_How Captios runs a branded portal prototype with Claude, from fork to demo. Distilled from the Sport Graphics engagement (Oct 2026: forked repo on 10/6, six build chats, polished demo build on 10/8, demo 10/16). Every chat in a prototype project should read this once, then live in the plan doc._

---

## 1. What you're building

A **clickable prototype** of a web portal: every screen works, on invented data saved in the browser, with the client's real branding and real option lists, deployed to a shareable URL with an in-context feedback tracker. It is **not** the product: no real backend, auth, payments, or integrations. Say so in the demo.

What makes it land with clients:

- **Real words, fake money.** Their real category names, item names, statuses, UOMs, report names and field labels; invented prices, people, addresses and order numbers.
- **Their branding on day one.** Official logos, and per-client (tenant) branding if they serve multiple end clients.
- **The headline moment** is whatever they said needs a developer ticket today, done self-serve in the demo.
- **The hidden plumbing made visible** (routing, schedules, statuses) on screen.
- A **"what's next" close** that maps the prototype onto the real build.

## 2. The stack (prototype-starter)

- Vite 5 + React 18 + TypeScript + Tailwind + shadcn/ui, React Router. Node 18+. **npm** (drop any `bun.lockb`).
- `npm install` → `npm run dev` → http://localhost:8080. With no `.env` it runs in **demo mode** (no login, feedback hidden).
- Optional Supabase backend: the in-context **feedback / issue tracker** (file an issue from any page with route, persona, viewport, build captured; `XX-001` keys; roles + RLS).
- Theming: semantic CSS-variable tokens in `src/index.css`, light/dark, palette switcher, ESLint rule blocking raw colors.
- Domain-neutral component catalog in `src/components/` (PageHeader, DataTable, StatusBadge, Field, EditableCard, StatCard, SelectTile, ConfirmDialog, EmptyState, MultiSelectList, DatePicker, PortalShell, …) — **reuse before building; register new reusable components in `CLAUDE.md`.**
- Two Claude Code skills in `.claude/skills/`: `sprint-plan` and `status-report`, plus a `docs/sprints/` convention for a weekly feedback loop after the demo (`docs/PROCESS.md`).
- `netlify.toml` for Netlify (SPA redirect, `npm run build` → `dist`).

### Which repo to fork
- **Clean start:** `Banksmyth/prototype-starter` (the original developer's shell). You'll redo Phase 0 cleanup, tenant scaffolding and the domain layer.
- **Reuse the SG work:** fork `imPaddle/sport-graphics-portal` instead when the new client is also a **multi-brand ordering / supply portal**. You keep: `src/tenants/` (multi-tenant branding engine), `src/domain/` (store, seed, deploy clock, visibility rules, kits/rollouts, reports), the simulated magic-link sign-in, admin shell, charts, and the feedback tracker wiring. Phase 0 then means *stripping SG data*, not building scaffolding. **Before anything else, delete SG/JD/Macy's logos in `public/brand/` and `public/tenants/`, SG categories in `src/domain/categories.ts`, the seed, `context/` docs, and the Supabase seed migration** — client material must not leak between engagements.

## 3. Laptop setup (one-time per machine)

Windows laptop, first time: install **Git** and **Node LTS** via `winget`; set git identity; GitHub auth by browser sign-in; set PowerShell execution policy `RemoteSigned` (CurrentUser) so npm runs. Clone to **`C:\dev\<client>-portal`**, never OneDrive (node_modules sync churn breaks everything). Connect that folder in the Claude desktop app.

Two PowerShell windows: one runs the dev server (`npm run dev`), the other is for git (`cd C:\dev\<client>-portal` first, every time).

## 4. How Claude and the laptop work together (the rules that matter)

Claude in the cloud cannot run commands on the laptop, write into `.claude/`, delete/rename files there, or push to a private GitHub repo. So:

1. **Claude stages files from the connected folder, builds and tests in the cloud, writes changed files back** (keep **CRLF** line endings). You run the dev server and git.
2. **Commit routine** (second PowerShell window): `cd C:\dev\<client>-portal` → `git add -A` → `git commit -m "…"` → `git push` → `git log --oneline -5`. Check that `git commit` prints "N files changed"; a skipped `git add` once committed nothing.
3. **Claude reads commit hashes** by staging `.git/logs/HEAD` after you push, and records them in the plan doc.
4. **Verify write-backs.** After writing files back, re-stage two or three and compare; one write-back once silently reverted. If git says "nothing to commit" after a chat, that's the symptom.
5. **Laptop offline when a chat finishes?** Claude leaves the changed files as a zip in the chat (repo-relative paths, CRLF) to unzip over the repo.
6. **Test on a production build** (`npm run build` + preview) with an automated browser run against the demo script steps before calling a chat done; record the check count ("35/35").
7. Pre-existing lint errors (shadcn `ui/`, tailwind config) are inherited; don't fix during the prototype, don't `npm audit fix --force`.

## 5. The phases

| Phase | What | Typical time |
|---|---|---|
| **0 Cleanup + run locally** | Rename, strip prior-client references, seed + admin email, neutral base brand, npm only, launcher Home, first commit | ½ day |
| **1 Multi-tenant branding** | `src/tenants/tenants.ts` single source of truth per client (slug, name, logo, HSL brand colors, radius, nav, copy, persona); `/c/:tenant/...` routes; `data-tenant` CSS vars; client switcher | ½–1 day — **can start before discovery**, names/logos are config edits later |
| **Discovery** | Walk the client's current system signed-in (read-only), the client call transcript, write `context/discovery-review.md`; capture real option lists to `context/real-options.md` | ½ day |
| **2 Build** | Spec first (`plan/build-spec.md`), approved by you, then **sequential build chats A→F**, one per section | 1 day per chat with Claude |
| **3 Polish + deploy + demo prep** | Responsive/dark pass, focus sweep, leftover-text scan, full run-through from Reset, presenter script, pre-demo checklist | 1 day |

Deploy (Netlify) and the feedback tracker (Supabase) go live **during Phase 1**, not at the end — the client can click the link early and you find hosting issues while they're cheap.

### Phase 0 checklist (from the SG run)
- Delete prior-client admin promotion migrations; `default_membership_for_new_users.sql` → new slug.
- New seed migration with project slug, issue prefix, bootstrap admin email; re-timestamp so it runs **last** (it writes to `feedback.invites`).
- `index.css` base brand neutral; `PaletteToggle` lineup reset; old issue-key comment refs removed.
- Renames: package name, `index.html` title, `.env.example`, `supabase/config.toml` (port 8080), README, SETUP, CLAUDE.md, logo fallbacks.
- Home = internal launcher (Demo / Clients / Welcome tabs); component Catalog page hidden from deployed nav (`VITE_SHOW_INTERNAL_NAV`).
- Runs at localhost:8080, committed + pushed.

### Phase 2 build-chat pattern
- **One chat per spec section, run in order** (shared data model + nav → parallel chats conflict in git). SG order: A Foundation (brands, sign-in, data model, personas, placeholders) → B core ordering flow → C orders/status → D admin (the headline) → E reports → E2 stretch → F polish.
- Screens owned by later chats ship as **"Being built" placeholders** so nav and roles can be tested now.
- Every build chat: reads plan + spec, builds only its section, tests against the demo script steps it owns, commits, **writes a handoff** (delivered / deferred / notes for the next chat) at the bottom of the spec and updates the Build status table + decision log.
- Keep a **cut list** in the spec ("if time runs short, cut in this order… never cut: …").

## 6. Design decisions that worked (reuse as defaults)

- **Simulated magic-link sign-in**: branded sign-in page → "check your inbox" → built-in demo inbox → signed in; the account decides tenant + role; a **Demo menu** persona switcher as the presenter shortcut; a **Demo accounts** cheat sheet on the sign-in page. Separate from the Supabase `/login` (feedback only).
- **Demo state in a React store saved to localStorage** with **Reset demo data**; a `DEMO_STATE_VERSION` bump reseeds old browsers; cross-tab sync so admin and a user can sit side by side.
- **Seed generated relative to reset time**, so date ranges and "N days ago" moments always line up. Reset the morning of the demo.
- **Real clock, not a fixed demo clock**: countdowns and status advancement use real time; document time-of-day effects in the demo script.
- **Users separated from locations**; roles = end user / manager / corporate / house admin; house admin lives at `/admin` in neutral house branding with a tenant filter.
- **Rules instead of clones** for permissions: attributes on the entity + a plain-English rule editor + live impact count + "Preview as X".
- **One shared domain layer** (`src/domain/`) with pure functions; pages read through hooks. Seeded "trouble" (a duplicate, a backorder, one entity that misbehaves) so reports and warnings have something to show.
- **Fiction rule** in CLAUDE.md: real option lists, invented money/people; tiles say "amounts are illustrative".
- Internal-only nav (launcher, component catalog) hidden on deployed builds.

## 7. Discovery and real-option capture

- Review the client's current system **signed in, read-only**: never click Save/Submit/Add to cart. Inventory screens, global chrome, flows, data per screen, pain points, then **Keep / Change / Add** and a prototype-mapping table.
- Pull the client call transcript (Fathom) into the review as "From the call" corrections.
- **Capture real option lists** (categories, statuses, UOMs, vendor names, report names + parameters, admin field labels, dropdowns) into `context/real-options.md`. **Leave out** prices, costs, addresses, names, emails, phones, order numbers. Note what *doesn't exist* in their system (so you know what you're inventing).
- **Old servers are slow and shared with real users.** Read one page at a time; never bulk-fetch reports or every category. SG's capture was stopped at ~430 items for this reason.

## 8. Branding

- Ask for official logo files early (transparent PNG, light + dark). Upload to project files, trim web exports to `public/brand/`, swap by theme in `AppLogo`, favicon/app icons.
- House brand neutral (often black/white); tenant colors provide color. Sample brand HSL from the logo when no guide exists and flag it as **provisional** in Open decisions.
- End-client logos on tenant pages, with a small "Powered by <house>" mark (confirm with client). Never redraw logos in code; use official files as-is.
- Ask for the brand font / guide. Keep the demo link private while real third-party logos are on it.

## 9. Hosting recipe

**Netlify (free, your GitHub login)**: install the Netlify GitHub app on the fork → new project from repo → rename to `<client>-portal-demo` → auto-deploys every push to `main` (~30 s). Turn the "Powered by Netlify" badge off (Project configuration → General). Check the site in incognito to see whether it's Private vs public; password protection is paid, so rely on an unguessable link + fictional data. Env vars (all scopes, **not** marked secret — the publishable key ships in the bundle and secret scanning would fail the build): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_FEEDBACK_PROJECT_SLUG`. Env vars are baked at build — **Trigger deploy** after changing them.

**Supabase (free) for the feedback tracker**: project `<client>-portal-feedback`, signed in with GitHub. No CLI on the laptop → combine all migrations into one `supabase/<client>_feedback_setup.sql` (plus trailing grants) and paste into the SQL Editor; test on a scratch Postgres first. Then: expose the `feedback` schema (Integrations → Data API → Exposed schemas), disable public sign-ups, set Site URL + redirect URLs (`https://<site>/**`, `http://localhost:8080/**`), add your user (auto-confirm) → promoted to admin on first sign-in, file a test issue end to end. Add reviewers via Authentication → Users → Add user. **Free tier pauses after ~1 week idle** — restore it the day before the demo. DB password stays with you, never in a doc.

Open decision to log every time: Netlify/Supabase on a personal account — transfer to Captios teams later?

## 10. Demo prep (Phase 3)

- Polish pass on every route at 390px light/dark and 1280px dark: no sideways scroll, focus ring on every stop, empty states on filtered views, text scan for TODO / placeholder / "Being built" / template leftovers / NaN / undefined.
- **Full run-through from Reset on a production build**, every demo step in order; record checks.
- Presenter script per step: **Click** (exact path) / **Say** (tied to what the client said on the call) / **What could go wrong → recover**; plus a 2-minute version, time-of-day notes, out-of-scope / what's-next close, and the ask for next steps.
- Pre-demo checklist for the day before and the morning of: latest deploy published, Supabase not paused, visibility decided, test issues closed, sign-ins tested on the live site, reset demo data that morning, Chrome ≥1440px at 100% (or 90% on 1280), light mode, one tab, notifications off, offline fallback (`git pull`, `npm install`, `npm run dev`).

## 11. Project hygiene (the plan doc is the memory)

- `plan/<client>-prototype-plan.md` is the **master brief**: brief, branding, codebase + tooling notes, hosting, phases, questions for client, open decisions, chat map, **decision log** (dated, one line each). Every chat reads it first and updates Status + Decision log before it ends.
- `plan/build-spec.md` holds screens, data model, acceptance criteria, build status table and per-chat handoffs.
- `context/` holds discovery and real-option captures; `plan/demo-script.md` the presenter script.
- Keep a running **Questions for the client** list; strike answered ones, don't delete.
- Record commit hashes per chat in both the plan and the spec.

## 12. Lessons learned (SG, Oct 2026)

- Moving the repo out of OneDrive on day two fixed most "it was working yesterday" problems. Start in `C:\dev`.
- Starting Phase 1 scaffolding before the discovery call cost nothing and bought a day.
- Deploying on day two surfaced the secret-scanning env var issue and the Private/public question early.
- One chat per section, sequential, with written handoffs, is what let six build chats land in two days without merge conflicts.
- Read-only capture of the real system is the single biggest credibility win in the demo ("you listened") — budget it, and be gentle with their server.
- Keep the stretch list honest; cut stretch items 2–4 and say "what's next" rather than ship half-screens.
- Always re-stage and diff after a write-back; always `git add -A` before commit; always reset demo data before presenting.
