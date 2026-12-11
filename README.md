# passel-barnvista

A **clickable prototype** of a modernized BarnVista for Passel Farms: training
(video, in-video questions, tests), SOP sign-off, work order alerts and
dashboards. It is a scoping prototype shown to the client on 2026-12-16. It is
not the product: no real backend, sign-in, integrations or data. Every person,
site, record, date and number on screen is invented.

Every screen is shown two ways from a switch in the demo bar: **Today** (the
current BarnVista screen rebuilt faithfully from reading the production source;
no code ported) and **Modernized** (the redesign), each at **Laptop** or
**Phone** width.

Built on the prototype-starter shell: Vite + React + TypeScript + Tailwind +
shadcn/ui, with an optional in-context feedback tracker backed by Supabase.

## Run it

```powershell
npm install
npm run dev
```

Open http://localhost:8080. With no `.env` it runs in **demo mode**: no sign-in,
and the feedback tracker shows a static preview. Use **npm** only (no bun).

To turn the feedback tracker on, copy `.env.example` to `.env`, add the Supabase
project URL and anon key, and follow [docs/SETUP.md](docs/SETUP.md).

## Read before changing anything

- [CLAUDE.md](CLAUDE.md): source-handling rules, the fiction rule, branding,
  the Today / Modernized conventions, and the component reuse contract.
- The plan and build spec live in the Claude project docs
  (`plan/passel-prototype-plan.md`, `plan/build-spec.md`).

## What's inside

```
public/brand/        BarnVista wordmark (light + white) and the Passel Farms mark,
                     official files used as supplied
src/
  components/        shared catalog (PageHeader, DataTable, StatusBadge, Field,
                     EmptyState, ...) + the shadcn ui/ kit
  features/feedback/ the in-context issue tracker (BV-001 keys)
  pages/             Home (launcher), Catalog (internal), Profile, auth, 404
  lib/               auth, supabase client, utils, status tones, internal-nav flag
  domain/            (Chat A) demo data model, seed and store
  screens/           (build chats) <area>/<Screen>.today.tsx + .modern.tsx pairs
supabase/migrations/ feedback schema + the passel-barnvista project seed
docs/                SETUP.md, PROCESS.md, theming/, sprints/
.claude/skills/      sprint-plan, status-report
```

## Deploying

`netlify.toml` builds with `npm run build` and publishes `dist/` with an SPA
redirect. Set the same `VITE_*` variables in Netlify (not marked secret) and
trigger a deploy after changing them. The Catalog link, palette switcher and the
launcher's Welcome tab are hidden on deployed builds unless
`VITE_SHOW_INTERNAL_NAV=true`.

## Confidentiality

Private repository. Client logos are in `public/brand/`; keep the deployed link
private while they are on it.
