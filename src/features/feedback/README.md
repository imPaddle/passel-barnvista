# BarnVista Prototype Feedback Module

In-context issue tracking + tagging for prototype project portals.
Designed to be lifted from this repo into any future Vite/React +
Supabase prototype with minimal rework.

## What's inside

- Project-scoped data model in a dedicated `feedback` schema with three
  roles (`admin`/`member`/`viewer`) enforced by RLS.
- Admin-invite flow via `feedback.invites` plus a
  `consume_invites_for_current_user` RPC the host app calls on sign-in.
- A floating capture widget for every prototype page that files an
  issue with context (route, persona, viewport, build) auto-captured.
- A right-side slide-out for browsing existing issues without leaving
  the page being reviewed, plus a full `/feedback` portal with list +
  detail.
- Inline mention + assignment notifications surfaced as an unread badge.
- Per-project tag set, per-project `BV-001`-style issue display keys.

## Extraction checklist

For a new prototyping project (call it `Acme`, slug `acme`):

1. **Copy the SQL.** Drop these into the new repo's
   `supabase/migrations/`:
   - `<ts>_feedback_init.sql`
   - `<ts>_feedback_bootstrap_admin.sql`
   - `<ts>_feedback_invites.sql`
   - `<ts>_feedback_notification_triggers.sql`
   You can keep the original timestamps, the file ordering is what
   matters.

2. **Write a new seed migration.** Look at
   `<ts>_seed_field_partner.sql` for the shape. Create the project row
   with your slug + display prefix (e.g. `AC`), seed your starter tags,
   and insert your first admin email into `feedback.invites`. Run
   `supabase db push`.

3. **Expose the schema.** In the Supabase dashboard, go to **API →
   Schemas** and add `feedback` to the exposed list. The PostgREST
   layer ignores tables in unexposed schemas, so this is required.

4. **Copy this directory** (`src/features/feedback/`) into the new repo
   at the same path.

5. **Install the client SDK** if it isn't already there:
   ```sh
   npm install @supabase/supabase-js
   ```

6. **Wire env vars.** Add to `.env.local` and your hosting provider:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
   - `VITE_FEEDBACK_PROJECT_SLUG=acme`

7. **Customise `feedback.config.ts`.** Set the sign-in copy and the
   `personaResolver` for your route shape so context snapshots tag
   issues with meaningful persona strings.

8. **Provide a Supabase session in the host app.** The module no longer
   ships its own auth UI. Your host app must already render an
   authenticated Supabase session and expose a `useAuth()` hook at
   `@/lib/auth` returning `{ session, user, loading, signOut }`. The
   hooks and components in this module import that path directly.

9. **Call the invite-claim RPC on sign-in.** In your `AuthProvider`'s
   `onAuthStateChange` handler, on `SIGNED_IN` events, call
   `supabase.schema("feedback").rpc("consume_invites_for_current_user")`.
   This promotes a newly-authenticated user with a pending invite into
   the right `project_members` row.

10. **Wire into `App.tsx`.** Inside `<BrowserRouter>`, mount the
    feedback routes behind your existing auth gate and drop the widget
    inside your gated shell:
    ```tsx
    import { FeedbackRoutes, FeedbackWidget } from "@/features/feedback";

    <Route element={<YourGatedLayout />}>
      <Route path="/feedback/*" element={<FeedbackRoutes />} />
      {/* your other gated routes */}
    </Route>
    ```
    Render `<FeedbackWidget />` once inside the gated layout. The widget
    self-suppresses on `/feedback/*` routes.

11. **Sign in as the seeded admin.** Sign into the host app with the
    email you seeded in step 2. The bootstrap trigger grants you admin
    on first sign-in.

That's it.

## What's not in v1

By design, see `PROTOTYPE_FEEDBACK_REQUIREMENTS.md` at the repo root.
Short version: element pinning, auto-screenshot, private-only comments,
mention/assign emails (deferred until a verified sending domain), daily
digests. All explicitly out of scope.
