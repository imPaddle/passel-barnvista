import { useEffect, useState } from "react";
import { Palette, ChevronDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * Preview switch for the base color palette (theming effort). Selects the
 * `data-theme` attribute on <html>, which picks one of the alternate base-token
 * themes in index.css (imported from tweakcn). "default" = no attribute = the
 * the app base. The app BRAND vars ride on top of every palette, and
 * the light/dark mode toggle (next-themes) is an independent axis.
 *
 * To add a palette: paste a tweakcn "Tailwind v3 + hsl" export as a
 * `[data-theme="x"]` (+ `.dark`) block in index.css, add its fonts to index.html,
 * then add one `{ name, label, swatch }` row to PALETTES here.
 *
 * `swatch` is the theme's primary hue (a preview dot in the menu) — presentational
 * per-theme data, not a themed token, so an inline color is intentional here.
 */
type Palette = { name: string; label: string; swatch: string };

// Green-leaning lineup (Peter's ask): greens/teals, then warm-earth companions.
// Each name maps to a [data-theme] block in index.css; "default" = the app base.
const PALETTES: Palette[] = [
  { name: "default", label: "Default", swatch: "hsl(99 42% 45%)" },
  { name: "nature", label: "Nature", swatch: "hsl(123 46% 34%)" },
  { name: "national-park", label: "National Park", swatch: "hsl(142 70% 22%)" },
  { name: "northern-lights", label: "Northern Lights", swatch: "hsl(140 53% 43%)" },
  { name: "ocean-breeze", label: "Ocean Breeze", swatch: "hsl(142 71% 45%)" },
  { name: "supabase", label: "Supabase", swatch: "hsl(151 67% 67%)" },
  { name: "amber", label: "Amber", swatch: "hsl(38 92% 50%)" },
  { name: "solar-dusk", label: "Solar Dusk", swatch: "hsl(26 90% 37%)" },
  { name: "stillwater", label: "Stillwater", swatch: "hsl(201 68% 32%)" },
  { name: "hi-contrast", label: "Hi Contrast", swatch: "hsl(142 100% 10%)" },
  { name: "mono", label: "Mono", swatch: "hsl(0 0% 9%)" },
];

const STORAGE_KEY = "fp-palette";
const NAMES = PALETTES.map((p) => p.name);

const applyPalette = (name: string) => {
  const el = document.documentElement;
  if (name === "default") el.removeAttribute("data-theme");
  else el.setAttribute("data-theme", name);
};

export const PaletteToggle = () => {
  const [palette, setPalette] = useState<string>(() => {
    const saved =
      typeof window !== "undefined"
        ? window.localStorage.getItem(STORAGE_KEY)
        : null;
    return saved && NAMES.includes(saved) ? saved : "default";
  });

  useEffect(() => {
    applyPalette(palette);
    window.localStorage.setItem(STORAGE_KEY, palette);
  }, [palette]);

  const active = PALETTES.find((p) => p.name === palette) ?? PALETTES[0];

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        className="flex items-center gap-1.5 rounded px-2 py-1 transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        aria-label={`Theme: ${active.label}. Click to change.`}
        title="Preview theme"
      >
        <Palette className="h-4 w-4 text-foreground" />
        <span className="text-xs font-medium text-foreground">{active.label}</span>
        <ChevronDown className="h-3 w-3 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuLabel className="text-xs">Theme</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuRadioGroup value={palette} onValueChange={setPalette}>
          {PALETTES.map((p) => (
            <DropdownMenuRadioItem
              key={p.name}
              value={p.name}
              className="gap-2 text-xs"
            >
              <span
                aria-hidden
                className="h-3 w-3 shrink-0 rounded-full border border-border"
                style={{ backgroundColor: p.swatch }}
              />
              {p.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
};
