# Theming

The template is themeable end to end: swap the color system, fonts, shadows, and
radius without touching component code, and offer users a light/dark toggle plus a
palette switcher. It is built to accept [tweakcn](https://tweakcn.com) theme
exports.

## How tokens work

Colors are **CSS variables** in `src/index.css` (`:root` = light, `.dark` = dark),
mapped to Tailwind color names in `tailwind.config.ts`. Values are stored as raw
**legacy-HSL channels** and the config wraps them:

```css
:root { --primary: 0 0% 9%; }         /* channels only */
```
```ts
// tailwind.config.ts
colors: { primary: "hsl(var(--primary))" }
```

Components only ever use the semantic Tailwind names (`bg-primary`, `text-brand`,
`border-border`, ...). An ESLint rule (`no-restricted-syntax` in
`eslint.config.js`) blocks raw palette classes (`bg-red-500`) so a theme change
always lands uniformly. See CLAUDE.md > "Component & theme compliance".

## Two token buckets

- **Bucket A — standard shadcn tokens** (`background`, `foreground`, `card`,
  `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`,
  `ring`, `radius`, the `sidebar-*` set). **tweakcn edits these natively** — an
  export repaints all of them.
- **Bucket B — custom tokens** the template adds: `brand` (+ `foreground` /
  `dark` / `light`), `brand-navy`, `success`, `warning`, `info`, `ai` (each with a
  `foreground`). **tweakcn does not know these** — you own them.

## The BASE / BRAND zone model

`src/index.css` splits each of `:root` and `.dark` into two labelled zones:

```css
:root {
  /* ===== BASE THEME — tweakcn-managed. A tweakcn HSL export REPLACES this block. */
  --background: …; --foreground: …; --primary: …; --border: …; --radius: …; …

  /* ===== BRAND THEME VARS — never touched by a tweakcn import. Owns Bucket B and
     any base-token overrides that tie the theme to your brand. */
  --brand: …; --brand-foreground: …; --success: …; --warning: …; --info: …; --ai: …;
  /* Optional overrides, e.g.  --ring: var(--brand);  (focus rings pick up brand) */
}
.dark { /* the same two zones, with dark values for BOTH */ }
```

Because a tweakcn export emits Bucket A only, importing one **replaces the BASE
zone and leaves the BRAND zone untouched**. The brand vars are additive and
cascade last, so their overrides win. That gives a clean two-step workflow:
**import a tweakcn base theme, then set your brand vars.**

> **Dark mode must define both zones.** If `.dark` redefines Bucket A but not
> Bucket B, `brand`/`success`/`warning`/etc. fall back to their light values and
> pale tints (e.g. `bg-brand-light`) glare on a dark background. Always supply
> dark values for the brand zone too.

## Importing a theme

Generate a theme in tweakcn, **export in HSL / "legacy" format** (not `oklch`, which
would not fit `hsl(var(--x))`), then run the pipeline instead of hand-converting:

```bash
pbpaste | npm run theme:import -- --name <slug> --label "<Label>"
```

It auto-detects the export format, converts to legacy-HSL channels, derives the
brand vars, and prints the ready-to-paste `[data-theme="<slug>"]` blocks plus the
exact `PaletteToggle` row and any fonts to load. See `scripts/README.md`.

## Switching themes at runtime

- **Palette** — `PaletteToggle` (in the top `DemoBanner`) cycles the `data-theme`
  attribute on `<html>`. Each alternate palette is a `[data-theme="x"]` (and
  matching `.dark`) block in `index.css`; add a row to `PALETTES` in
  `PaletteToggle.tsx` with a swatch color.
- **Mode** — light/dark is an independent axis, driven by `next-themes`. Default
  (no `data-theme`) uses the template's base palette.

## What each theme controls

- **Accents follow the theme** — `--brand` is your primary accent; nav highlights,
  links, primary buttons, and tints reskin on a swap with no component changes.
- **Semantics stay fixed** — `success`/`warning`/`info`/`ai` keep their universal
  meanings (a "success" is green in any theme).
- **Fonts, shadows, charts are theme-driven** via `tailwind.config.ts`
  (`fontFamily`, `boxShadow`, `colors.chart`). The default uses the system font
  stack + Tailwind's stock shadow scale; imported themes can bring their own.
  Theme fonts load from Google Fonts in `index.html` — trim that list to the
  families your themes actually use.
