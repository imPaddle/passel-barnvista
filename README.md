# prototype-starter

A batteries-included starter for building **clickable product prototypes** that
you put in front of real users, gather feedback on, and iterate on weekly.

Built with Vite + React + TypeScript + Tailwind + shadcn/ui, it ships two things
most prototypes end up needing and rebuilding badly:

- **In-context feedback / issue tracker.** File an issue from any page with the
  route, persona, viewport, and build auto-captured; browse issues without
  leaving the page; per-project tags and `PR-001`-style keys; roles + RLS. Backed
  by Supabase.
- **A weekly delivery loop.** Two Claude Code skills (`sprint-plan` and
  `status-report`) turn feedback into an implementation plan and reconcile what
  actually shipped, plus a dated `docs/sprints/` convention. See
  [docs/PROCESS.md](docs/PROCESS.md).

- **Full theming.** A semantic-token color system with light/dark and a runtime
  palette switcher, built to accept [tweakcn](https://tweakcn.com) exports (`npm
  run theme:import`), with an ESLint rule that keeps colors on the tokens. See
  [docs/theming/README.md](docs/theming/README.md).

Plus a polished, domain-neutral component catalog.

## Quickstart

```bash
bun install          # or: npm install
bun dev              # or: npm run dev
```

That's it — it runs with **no configuration**. Out of the box the app is in
demo mode: no sign-in, and it opens on a Welcome landing that launches an
example portal (overview, list, detail, settings) you build your prototype on.

**Turn on the backend when you want auth and feedback.** Copy `.env.example` to
`.env` and add a Supabase project, which enables the in-context feedback
tracker; set `VITE_REQUIRE_AUTH=true` to also require sign-in. Full walkthrough
(create the project, run the migrations, seed, first admin) is in
[docs/SETUP.md](docs/SETUP.md). The feedback module documents its own internals
in [src/features/feedback/README.md](src/features/feedback/README.md).

## What's inside

```
src/
  components/        domain-neutral catalog (PageHeader, DataTable, StatusBadge,
                     Field, EmptyState, ...) + the shadcn ui/ kit
  features/feedback/ the in-context issue tracker (portable module)
  pages/             Home (Welcome + Prototype tabs), Catalog, Profile, auth, 404
  pages/app/         the example portal (overview, items, detail, settings)
  lib/               auth, supabase client, utils, status tones
supabase/migrations/ feedback schema + an example project seed
docs/                PROCESS.md, SETUP.md, theming/
.claude/skills/      sprint-plan, status-report
```

Start building by adding routes to `src/App.tsx` and pages under `src/pages/`.
Reach for the catalog in `src/components/` before hand-rolling UI; the
conventions are in [CLAUDE.md](CLAUDE.md).

## Deploying

The repo includes a `netlify.toml` for Netlify (an SPA redirect + build command).
Any static host works: `bun run build` outputs to `dist/`. Set the same
`VITE_*` env vars in your host.

## License

Not yet chosen. Add a `LICENSE` file (MIT or Apache-2.0 are the usual picks for a
permissive starter) before publishing this repo publicly.
