# scripts

## import-theme

Convert a pasted **shadcn** or **tweakcn** theme export into an app
alternate-palette block for `src/index.css`.

Our tokens are legacy HSL: vars store raw channels (`142 70% 22%`) and
`tailwind.config.ts` wraps them with `hsl(var(--x))`. Pasted exports come in three
flavors and only one works raw:

| Export value | Works raw? | Handled |
|---|---|---|
| `142 70% 22%` (tweakcn "Tailwind v3 + hsl") | yes | passthrough |
| `#2e7d32` (hex) | no | converted |
| `oklch(0.205 0 0)` (shadcn default) | no — would yield `hsl(oklch(...))` | converted |

The script auto-detects the format per token, converts every color to HSL channels,
maps `--sidebar` → `--sidebar-background`, derives the BRAND vars (`--brand` = the
theme's primary; `--brand-dark/light/navy` in-family; achromatic primaries stay gray),
and passes through `radius` / fonts / shadows / charts. Translucent values
(`oklch(1 0 0 / 10%)`, `hsl(... / .1)`) are preserved as `H S% L% / A` — valid inside
`hsl(var(--x))` because the config has no `<alpha-value>` placeholder.

### Usage

```bash
# from a file
npm run theme:import -- --name ocean-breeze --label "Ocean Breeze" --file export.css

# or pipe from the clipboard
pbpaste | npm run theme:import -- --name mono --label "Mono"
```

Stdout is the ready-to-paste CSS block(s). Stderr prints the next steps: the exact
`PaletteToggle` row (with a swatch from the light primary) and any non-system fonts to
add to `index.html`. Wiring stays a small, reviewable human step — nothing is written
in place. It also warns about missing tokens (e.g. shadcn oklch exports omit
`--destructive-foreground`).

See `docs/theming/token-audit.md` for the BASE/BRAND architecture.
