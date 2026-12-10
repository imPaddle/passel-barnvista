# <Client> – Portal Prototype Plan

_The project's master brief. Every chat reads this first and updates the Status + Decision log before it ends._

## Brief
- **Client:** <name> (<website>). <What they do, who their end clients are.>
- **Ask:** <one sentence — e.g. "A portal prototype with different branded experiences per end client.">
- **Demo date:** <date>
- **Branding:** <logos received? light/dark? brand guide? house palette?>
- **Scope (from the <date> call):** <main focus; what's second; what's "what's next" only>
- **Current-system review:** `context/discovery-review.md`. Real option lists: `context/real-options.md`.
- **Build spec:** `plan/build-spec.md`. **Presenter script:** `plan/demo-script.md`.

## House branding
| File | What it is | Use |
|---|---|---|
| `<logo>_BLK.png` / `_WHT.png` | <lockup / mark / tagline> | <where it appears> |

- Trimmed web exports in `public/brand/`; `AppLogo` swaps black/white by theme.
- Palette: <house colors>; tenant colors provide the color.
- Font: <known / ask client>.
- End-client pages: client logo leads; "Powered by <house>" mark (TBC with client).

## Codebase
- Local folder: `C:\dev\<client>-portal`. Connected in Claude.
- Git: origin = <your fork>, upstream = <source repo>. Latest commits: <hash per chat>.
- Commit routine: second PowerShell window → `cd C:\dev\<client>-portal` → `git add -A` → `git commit -m "…"` → `git push` → `git log --oneline -5`.
- Stack: Vite 5 + React 18 + TS + Tailwind + shadcn/ui; npm; `npm run dev` → http://localhost:8080; demo mode without `.env`.
- Conventions: repo `CLAUDE.md` (component catalog, theme tokens, motion rules, multi-tenant branding, fiction rule, wording rules).
- Domain data: `src/domain/`. Tenants: `src/tenants/`. Theme tokens: `src/index.css`.
- Remote-tool limits + write-back/CRLF rules: see playbook §4.

## Hosting (Netlify)
- Project `<client>-portal-demo` → https://<client>-portal-demo.netlify.app. Auto-deploys from `main`.
- Private vs public: <decide before sharing>. Badge off.
- Env vars (not secret): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_FEEDBACK_PROJECT_SLUG=<slug>`. Redeploy after changes.
- Deploys: <date, hash, note>

## Supabase (feedback tracker)
- Org / project / URL: <…>. DB password held by Nate (not stored here).
- Setup script: `supabase/<client>_feedback_setup.sql` pasted into SQL Editor.
- [ ] Setup script run (slug `<slug>`, prefix `<XX>`, admin invite <email>)
- [ ] `feedback` schema exposed
- [ ] Public sign-ups disabled; Site URL + redirect URLs set
- [ ] Nate's user created → admin
- [ ] Netlify env vars + redeploy
- [ ] End-to-end test issue filed and visible at `/feedback`
- [ ] Feedback modules mapped to prototype areas
- Free tier pauses after ~1 week idle — check before the demo.

## Phase 0 checklist
- [ ] Prior-client references stripped (migrations, seed, logos, categories, context docs)
- [ ] Seed migration: slug / prefix / admin; runs last
- [ ] Neutral base brand; palette toggle reset
- [ ] Renames (package, index.html, .env.example, config.toml, README, SETUP, CLAUDE.md)
- [ ] Home = internal launcher; Catalog hidden on deployed builds
- [ ] Running locally; committed + pushed (`<hash>`)

## Phase 1 — multi-tenant branding
- Config: `src/tenants/tenants.ts`; `HOUSE_TENANT` = neutral view.
- Tenants: <list, with "fictional placeholder" vs real>.
- Routes: `/c/:tenant/...` + `/app/...`; unknown slug → not-found.
- Status: <…>

## Phase 2 — build
- Spec: `plan/build-spec.md`.
- Chat A – <…>: <status / hash>
- Chat B – <…>:
- Chat C – <…>:
- Chat D – <…>:
- Chat E – <…>:
- Chat F – Polish & demo prep:

## Phase 3 — polish, deploy, demo prep
- [ ] Netlify connected, renamed, smoke-tested
- [ ] Feedback tracker live
- [ ] House branding applied
- [ ] Polish / responsive / dark pass
- [ ] Full demo run-through on a production build from Reset
- [ ] Presenter materials (`plan/demo-script.md`)
- [ ] Decide Private vs public before sharing
- [ ] Pre-demo checklist (day before + morning of) — see template in `plan/demo-script.md`

## Phased plan
| Phase | What | Target | Status |
|---|---|---|---|
| 0 | Cleanup + rename + run locally | | |
| 1 | Multi-tenant scaffolding | | |
| 2 | Build chats A→F | | |
| 3 | Polish, deploy, demo prep | | |
| — | Demo | <date> | |

## Questions for <Client>
1. <Top 2–3 jobs the portal does for their end clients?>
2. <Who logs in (roles)?>
3. <Real client names/logos for the demo, or placeholders?>
4. <Brand font / guide / accent color? OK to show "Powered by <house>"?>
5. <Who gets feedback-tracker logins after the demo?>
<strike answered ones with ~~…~~; keep numbering>

## Open decisions
- <brand colors provisional>
- <Netlify private vs public>
- <personal Netlify/Supabase accounts → Captios later?>
- <keep or remove upstream remote?>

## Chat map
1. **Planning HQ** — decisions, scope, new context; updates this doc.
2. **Phase 0 – Cleanup & local setup**
3. **Phase 1 – Multi-tenant branding**
4. **Discovery – current system review**
5. **Phase 2 – build chats, one at a time, in order** (spec §7)
6. **Chat F – Polish & demo prep**

## Decision log
- <YYYY-MM-DD>: <one line>
