# Project instructions

This is a **clickable prototype** built on the prototype-starter shell. These
instructions set the quality bar and the reuse contract; keep them current as the
prototype grows.

## Specs and definition of done

- **Read every issue spec in full before building or reporting on it.** Issue
  bodies are often long, multi-section requirement docs. Read the whole thing, end
  to end, every time. Do not skim, do not stop at the section that matches the
  current work item, and do not reconstruct a spec from memory or a sprint-plan
  summary. A full issue read = title + body + pinned screenshot + comments + tags;
  the comments carry decisions the body omits.
- **This is a prototype: deliver the prototype-appropriate scope in full, and log
  the rest.** Some specs are written at real-app fidelity and include things a
  clickable mock cannot honestly show: real backend/persistence, network loading /
  error-with-retry states, multi-user concurrency, time-based lifecycles (expiry
  timers, scheduled notifications). Those are legitimately deferred to the real
  product. But the **visible flow** - every form, screen, filter, state, and
  interaction the stakeholder would react to - is prototype scope and must be
  built completely. Never let a simplified or subset visible flow (a thinner form,
  a stubbed filter, a missing screen) pass as done under cover of "it's a
  prototype."
- **Delivery is complete only when the prototype scope is fully delivered AND the
  deferred items are named** (by section) as deferred. If any visible flow is
  partial, it is not done. When in doubt, under-claim.
- Cross-check the spec against the code and the tracker before writing any status
  report; a checkbox or a for-approval status is a hint, not proof of completion.

## UI conventions

- **No spinners on number inputs.** Never show the native increment/decrement
  spinners on `<input type="number">`. Money, year, and quantity fields read
  cleaner without them. A global rule in `src/index.css` (`@layer base`,
  `input[type="number"]`) strips them app-wide; do not add per-input spinner
  styling back, and keep the global rule intact when touching `index.css`.
- **Decimal number inputs need `step="any"`.** Without it, native validation
  silently blocks form submit on values like `4.35` even though the button looks
  enabled.

## Design and motion

Hold new UI to a high, calm, trustworthy bar (prototypes are shown to real,
often non-technical users). Elegance comes from restraint and polish, not flash.
`src/pages/Home.tsx` shows the intended level of finish; match it. Concretely:

- **Purposeful motion, never decorative.** Add transitions to state changes and
  entrances, not everywhere. Favor high-impact moments: one well-orchestrated
  entrance with a short staggered cascade beats scattered micro-interactions.
  Keep durations quick (150-500ms) and easing soft (`ease-out`).
- **Always pair motion with a `motion-reduce:` fallback** (e.g.
  `motion-reduce:animate-none`, `motion-reduce:transition-none`). No exceptions.
- **Direction-aware where it clarifies flow.** In wizards/steppers, slide new
  content in from the side the user is heading toward (forward = from the right,
  back = from the left).
- **Tactile, restrained micro-interactions.** Buttons and selectable cards may
  lift slightly on hover (`hover:-translate-y-0.5` + a soft shadow), compress on
  press (`active:scale-[0.99]`), and nudge their arrow icon. Keep it subtle.
- **Keyboard-accessible by default.** Every custom/interactive control gets a
  visible focus ring (`focus-visible:ring-2 focus-visible:ring-brand/40` or
  similar). Use real `<button>`s, disable states honestly.
- **Use the full width; don't trap content in a narrow left column.** Flow related
  fields across the row and use multi-column layouts on `md`/`lg`. Cap only
  single-input or reading-width blocks (e.g. `max-w-2xl`), and balance long
  headings with `text-balance`.
- **Numeric alignment.** Use `tabular-nums` on money, years, and other figures.
- **Theme via tokens** (see below), never hardcoded hex. Enforced by ESLint.

## Component & theme compliance (reuse, don't rebuild)

**Reuse an existing anchor when one fits; when none does, build the new pattern as
a registered reusable component - don't hand-roll a one-off inline.** In order:

1. **Check the catalog below first.** Before you hand-roll a header, table, status
   pill, search box, back link, eyebrow, form field, stat tile, selectable card,
   or dialog, see whether an anchor already covers it. Prefer composing or
   extending it (a new prop, a `children` slot, a `className`) over forking it.
2. **No anchor fits? Build one.** A genuine new pattern is fine. Build it as a
   reusable component in `src/components/` held to the same bar (semantic tokens,
   `cn()`, a11y, a `motion-reduce:` fallback for any motion), then **register it by
   adding a one-line entry to this catalog** so it becomes the next anchor. Don't
   bury a reusable pattern inline in a page.

**Shared components (`src/components/`) - use these:**

- **`PageHeader`** - every page's title block. Props: `title` (ReactNode),
  `subtitle`, `actions`, `eyebrow`, `leading`. Don't hand-roll an `<h1>` header.
- **`SectionHeader`** - the uppercase "eyebrow" label above a group of fields.
- **`BackLink`** - the "Back to X" nav affordance (`to` for a route, `onClick`
  for history-back).
- **`SearchInput`** - the search box (leading icon + `type="search"`; controlled
  via `value` / `onChange` + `ariaLabel`).
- **`SortHeader` + `useSort`** - sortable table columns; they emit `aria-sort`.
- **`DataTable`** - data tables via a column config (`sort`, `selection`,
  `rowWrapper`, `footer`, scroll/stack modes). Don't hand-roll a `<table>`.
- **`StatusBadge` + `statusToneClass`** - every tinted status pill; the tone comes
  from the shared `StatusTone` union in `@/lib/status`.
- **`Field` / `ReadOnlyField`** - the form field grouping (label + control slot +
  help + error) and its read-only display twin. Don't hand-roll a
  label+input+error stack.
- **`EditableCard`** (+ `EditField`) - a card whose fields switch between a
  read-only summary and an explicit edit mode with Save/Cancel (draft committed on
  Save, not per keystroke).
- **`StatCard`** - the dashboard KPI tile (uppercase label, optional leading
  `icon`, large tabular figure, optional `helper`, staggered fade-in via `delay`).
- **`CollapsibleCard`** - a Card whose body collapses behind a clickable header
  (controlled via `open`/`onOpenChange`, or uncontrolled via `defaultOpen`).
- **`SelectTile`** - the interactive bordered-tile button shell behind every
  selectable / actionable card (hover-lift, focus ring, `active:scale`).
- **`EntityLink`** - the one inline cross-reference treatment: a subtle inline
  `<Link>` for when an object's subtext names another navigable object. `to` is
  nullable (renders plain text when absent). Pass `source` (a `NavSource` from
  `lib/navSource`) so the destination's back link points where you came from.
- **`RowLink` + `RowChevron`** - the one clickable-row treatment: a whole-row
  `<Link>` with the standard hover highlight, focus ring, and trailing chevron.
  The tokens live in `clickableRowInteraction`, which `DataTable`'s row-click
  styling also reuses.
- **`ConfirmDialog`** - every confirm / decline / delete modal: title,
  description, optional body `children`, `destructive`, `confirmDisabled`,
  `closeOnConfirm`. Don't hand-roll a `Dialog`/`AlertDialog` for a confirmation.
- **`PanelDialogHeader`** - the bordered header band for `p-0` "panel" dialogs.
- **`ViewTab`** - the segmented "Action needed / All" switch above a queue.
  **`FilterPill`** - a rounded-full toggle chip for a filter facet.
  **`AmountRangeFilter`** - the min/max `$` range inputs.
- **`EmptyState`** - the card empty-state (centered icon + optional title +
  message + optional action). For an empty *table*, use `DataTable`'s `empty`.
- **`MultiSelectList`** - the bordered, scrollable checkbox list for picking
  several options at once (controlled via `selected` + `onChange`, optional
  `searchable` + select-all/clear-all).
- **`DatePicker`** - the general free-date / date-of-birth picker (Popover +
  Calendar). **`InfoTooltip`** - the inline help tooltip. **`MermaidBlock`** -
  render a Mermaid diagram from a string.
- **`FullScreenPage`** - the wrapper for a standalone (non-shell) full-screen
  page; owns the single `pt-12` DemoBanner offset (`center={false}` for
  top-aligned).
- **`PortalShell`** - the responsive portal layout (collapsible left sidebar / a
  mobile drawer) for a multi-section area; pass `navItems` + `identityBlock`.
- **`AppLogo`** - the brand slot (image via `src` / `VITE_APP_LOGO_SRC`, or a text
  wordmark fallback). **`PaletteToggle`** - the light/dark + theme control.
- **`GatedLayout`** - the auth gate; mount app-wide context providers here around
  `<Outlet />`. **`DemoBanner`** - the fixed top chrome. **`FeedbackWidget`** /
  **`FeedbackRoutes`** (from `@/features/feedback`) - the in-context issue tracker.
- Plus the shadcn kit in `src/components/ui/` (Card, Button, Dialog, Badge,
  Select, Checkbox, Input, ...).

**Theme via semantic tokens, never raw palette.** Use the CSS-variable tokens
(`brand`, `success`, `warning`, `destructive`, `info`, `ai`, `muted`,
`muted-foreground`, `border`, `foreground`, ...) with `cn()`. **Never use a raw
Tailwind palette class** (`bg-red-500`, `text-blue-700`, `border-gray-200`, ...)
or a hardcoded hex in a component. An ESLint rule (`no-restricted-syntax` in
`eslint.config.js`) blocks palette classes at lint/CI - the backstop that keeps
drift from creeping back in no matter who or what wrote the code. `bg-black/x`,
`bg-white`, `text-white` and arbitrary values (`bg-[#…]`) are allowed (scrims,
contrast rings). For a genuine exception, add
`// eslint-disable-next-line no-restricted-syntax` with a one-line reason (the one
shipped exception is Mermaid diagram init).
