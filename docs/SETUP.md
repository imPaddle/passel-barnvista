# Setup

Get the prototype running end to end: the app, auth, and the in-context feedback
module. Budget ~15 minutes for a fresh Supabase project.

## 1. Install and run

```bash
bun install          # or: npm install
cp .env.example .env
bun dev              # or: npm run dev
```

The app boots but auth and feedback will not work until Supabase is wired up
(below).

## 2. Create a Supabase project

1. Create a project at [supabase.com](https://supabase.com).
2. In **Project Settings > API**, copy the **Project URL** and the **anon /
   publishable key** into `.env`:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`

## 3. Run the migrations

The `supabase/migrations/` folder ships the entire `feedback` schema (tables,
roles, RLS, invite flow, notification triggers) plus one example project seed
(`00000000000001_seed_example.sql`).

Using the Supabase CLI ([install](https://supabase.com/docs/guides/local-development)):

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

## 4. Seed your project

Edit `supabase/migrations/00000000000001_seed_example.sql` before (or re-run
after) the push. Set three things:

- the **project slug** (must equal `VITE_FEEDBACK_PROJECT_SLUG` in `.env`),
- the **display name** and **issue prefix** (e.g. `AC` gives `AC-001` keys),
- the **bootstrap admin email** (the first account promoted to admin on sign-in).

Then set `VITE_FEEDBACK_PROJECT_SLUG` in `.env` to match the slug.

## 5. Expose the `feedback` schema

In the Supabase dashboard: **Project Settings > API > Exposed schemas** (or **API
> Settings** depending on dashboard version), add `feedback` to the list.
PostgREST ignores tables in unexposed schemas, so the app cannot read issues
without this. This is the most common "why is feedback empty" cause.

## 6. Create the first user + sign in

There is no in-app signup by design (prototypes invite a known group). Create the
first user in **Authentication > Users > Add user**, using the same email you
seeded as the bootstrap admin in step 4. Sign in at `/login`; the bootstrap
trigger promotes you to admin on first sign-in. From the `/feedback` portal's
Team page, admins invite everyone else.

## 7. Verify

- Sign in, land on `/` (the demo home).
- The floating feedback widget appears; file a test issue.
- It shows up in the `/feedback` portal with your route/persona/build captured.

## Branding + copy (optional)

All optional, with defaults (see `.env.example`): `VITE_APP_NAME`,
`VITE_APP_LOGO_SRC` (drop an image in `public/` and point here; a text wordmark
is used if unset), and the `VITE_FEEDBACK_*` copy overrides.

## Theming (optional)

Colors are semantic CSS-variable tokens in `src/index.css` (`brand`, `success`,
`warning`, `info`, `ai`, `muted`, `border`, ...). Edit them directly, or import a
[tweakcn](https://tweakcn.com) theme with `npm run theme:import`. A light/dark
toggle and a palette switcher ship in the top bar. An ESLint rule blocks raw
Tailwind palette classes so colors stay on the tokens. Full guide, including the
tweakcn import workflow and the BASE/BRAND token model:
[docs/theming/README.md](theming/README.md).
