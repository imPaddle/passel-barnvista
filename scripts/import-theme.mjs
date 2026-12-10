#!/usr/bin/env node
/**
 * import-theme — convert a pasted shadcn / tweakcn theme export into an app
 * alternate-palette block ready to drop into src/index.css.
 *
 * Why this exists: our tokens are legacy HSL — vars store raw channels ("142 70% 22%")
 * and tailwind.config wraps them with hsl(var(--x)). Pasted exports come in three flavors
 * (raw HSL channels, hex, or oklch); oklch and hex do NOT work raw (they'd yield
 * hsl(oklch(...)) / hsl(#hex)). This script auto-detects the value format, converts every
 * color token to legacy HSL channels, maps --sidebar -> --sidebar-background, derives the
 * the app BRAND vars (brand = the theme's primary; brand-dark/light/navy in-family;
 * achromatic primaries stay gray), and passes through radius / fonts / shadows / charts.
 * Translucent colors (oklch(... / 10%), hsl(... / .1)) are preserved as "H S% L% / A"
 * (valid inside hsl(var(--x)) since the config has no <alpha-value> placeholder).
 *
 * Usage:
 *   node scripts/import-theme.mjs --name ocean-breeze --label "Ocean Breeze" --file export.css
 *   pbpaste | node scripts/import-theme.mjs --name mono --label "Mono"
 *
 * It prints the two CSS blocks, then a "next steps" footer: the exact PaletteToggle row
 * (swatch = the light primary) and any non-system font families you must add to index.html.
 * Wiring stays a human step on purpose (small, reviewable). Nothing is written in place.
 */
import { readFileSync } from "node:fs";

// ---------------------------------------------------------------- color math
function hexToHsl(hex) {
  let h = hex.slice(1);
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  if (h.length === 8) h = h.slice(0, 6); // ignore hex alpha for simplicity
  const r = parseInt(h.slice(0, 2), 16) / 255;
  const g = parseInt(h.slice(2, 4), 16) / 255;
  const b = parseInt(h.slice(4, 6), 16) / 255;
  return rgbToHsl(r, g, b);
}
function rgbToHsl(r, g, b) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0, l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}
function oklchToHsl(L, C, H) {
  const hr = (H * Math.PI) / 180;
  const a = C * Math.cos(hr), b = C * Math.sin(hr);
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l3 = l_ ** 3, m3 = m_ ** 3, s3 = s_ ** 3;
  let R = 4.0767416621 * l3 - 3.3077115913 * m3 + 0.2309699292 * s3;
  let G = -1.2684380046 * l3 + 2.6097574011 * m3 - 0.3413193965 * s3;
  let B = -0.0041960863 * l3 - 0.7034186147 * m3 + 1.707614701 * s3;
  const gamma = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  const cl = (c) => Math.min(1, Math.max(0, gamma(c)));
  return rgbToHsl(cl(R), cl(G), cl(B));
}
const round = (n) => Math.round(n * 100) / 100;
function fmt([H, S, L], alpha) {
  const s = round(S);
  const base = `${s === 0 ? 0 : round(H)} ${s}% ${round(L)}%`;
  return alpha != null ? `${base} / ${alpha}` : base;
}

// Normalize any single color value to legacy HSL channels. Returns null if not a color
// (so the caller passes it through verbatim — fonts, radius, shadow strings, etc.).
function toChannels(raw) {
  const v = raw.trim();
  // already raw channels: "H S% L%" optionally "/ A"
  if (/^-?[\d.]+\s+[\d.]+%\s+[\d.]+%(\s*\/\s*[\d.]+%?)?$/.test(v)) {
    const m = v.match(/\/\s*([\d.]+)(%?)/);
    if (m) {
      const a = m[2] ? parseFloat(m[1]) / 100 : parseFloat(m[1]);
      return v.replace(/\s*\/\s*[\d.]+%?/, ` / ${a}`);
    }
    return v.replace(/\s+/g, " ");
  }
  let m;
  if ((m = v.match(/^#([0-9a-fA-F]{3,8})$/))) return fmt(hexToHsl("#" + m[1]));
  if ((m = v.match(/^hsla?\(\s*([\d.]+)(?:deg)?[\s,]+([\d.]+)%[\s,]+([\d.]+)%(?:[\s,/]+([\d.]+)(%?))?\s*\)$/))) {
    const a = m[4] != null ? (m[5] ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : null;
    return fmt([parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])], a);
  }
  if ((m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+)(%?))?\s*\)$/))) {
    const a = m[4] != null ? (m[5] ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : null;
    return fmt(rgbToHsl(+m[1] / 255, +m[2] / 255, +m[3] / 255), a);
  }
  if ((m = v.match(/^oklch\(\s*([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/))) {
    const a = m[4] != null ? (m[5] ? parseFloat(m[4]) / 100 : parseFloat(m[4])) : null;
    return fmt(oklchToHsl(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3])), a);
  }
  return null; // not a color
}

// ---------------------------------------------------------------- parsing
function parseBlock(css, selector) {
  const re = new RegExp(selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{([^}]*)\\}");
  const m = css.match(re);
  if (!m) return null;
  const map = {};
  for (const line of m[1].split(";")) {
    const mm = line.match(/--([\w-]+)\s*:\s*(.+)/s);
    if (mm) map[mm[1].trim()] = mm[2].trim();
  }
  return map;
}

// ---------------------------------------------------------------- emit
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
const BASE = [
  "background", "foreground", "card", "card-foreground", "popover", "popover-foreground",
  "primary", "primary-foreground", "secondary", "secondary-foreground",
  "muted", "muted-foreground", "accent", "accent-foreground",
  "destructive", "destructive-foreground", "border", "input", "ring",
];
const SIDEBAR = [
  ["sidebar-background", "sidebar"], ["sidebar-foreground", "sidebar-foreground"],
  ["sidebar-primary", "sidebar-primary"], ["sidebar-primary-foreground", "sidebar-primary-foreground"],
  ["sidebar-accent", "sidebar-accent"], ["sidebar-accent-foreground", "sidebar-accent-foreground"],
  ["sidebar-border", "sidebar-border"], ["sidebar-ring", "sidebar-ring"],
];
const SHADOWS = ["shadow-2xs", "shadow-xs", "shadow-sm", "shadow", "shadow-md", "shadow-lg", "shadow-xl", "shadow-2xl"];
const CHARTS = ["chart-1", "chart-2", "chart-3", "chart-4", "chart-5"];

function col(map, key, ctx, warnings) {
  const raw = map[key];
  if (raw == null) { warnings.push(`missing token --${key} in ${ctx}`); return "0 0% 0%"; }
  const c = toChannels(raw);
  if (c == null) { warnings.push(`could not parse --${key}: "${raw}" in ${ctx}`); return raw; }
  return c;
}

function brandVars(primaryCh, primaryFgCh, mode) {
  const [H, S, L] = primaryCh.split(" ").map(parseFloat); // H S% L%
  const gray = S < 3;
  const g = (l) => `0 0% ${Math.round(l)}%`;
  if (gray) {
    return mode === "light"
      ? { brand: primaryCh, "brand-foreground": primaryFgCh, "brand-dark": g(Math.max(L - 8, 6)), "brand-light": "0 0% 94%", "brand-navy": g(Math.min(L + 10, 40)), "brand-navy-foreground": primaryFgCh }
      : { brand: primaryCh, "brand-foreground": primaryFgCh, "brand-dark": g(Math.min(L + 6, 99)), "brand-light": "0 0% 18%", "brand-navy": g(Math.max(L - 10, 50)), "brand-navy-foreground": primaryFgCh };
  }
  return mode === "light"
    ? {
        brand: primaryCh, "brand-foreground": primaryFgCh,
        "brand-dark": `${round(H)} ${round(clamp(S + 6, 0, 100))}% ${round(clamp(L * 0.65, 18, 42))}%`,
        "brand-light": `${round(H)} ${round(clamp(S * 0.5, 25, 60))}% 94%`,
        "brand-navy": `${round(H)} ${round(clamp(S + 12, 40, 90))}% ${round(clamp(L * 0.58, 22, 32))}%`,
        "brand-navy-foreground": "0 0% 100%",
      }
    : {
        brand: primaryCh, "brand-foreground": primaryFgCh,
        "brand-dark": `${round(H)} ${round(S)}% ${round(clamp(L + 14, 55, 72))}%`,
        "brand-light": `${round(H)} ${round(clamp(S * 0.4, 10, 45))}% 16%`,
        "brand-navy": `${round(H)} ${round(S)}% ${round(clamp(L + 6, 46, 60))}%`,
        "brand-navy-foreground": primaryFgCh,
      };
}

function emit(name, map, mode, warnings) {
  const sel = mode === "light" ? `[data-theme="${name}"]` : `[data-theme="${name}"].dark`;
  const ctx = `${name}.${mode}`;
  const out = [`  ${sel} {`];
  for (const t of BASE) out.push(`    --${t}: ${col(map, t, ctx, warnings)};`);
  if (mode === "light" && map.radius) out.push(`    --radius: ${map.radius};`);
  for (const [ours, theirs] of SIDEBAR) out.push(`    --${ours}: ${col(map, theirs, ctx, warnings)};`);
  const bv = brandVars(col(map, "primary", ctx, warnings), col(map, "primary-foreground", ctx, warnings), mode);
  out.push(`    /* Accent (brand) follows this theme${mode === "dark" ? " (dark)" : "; brand-navy a deeper in-family shade for internal surfaces"}. Semantics stay fixed from :root. */`);
  for (const [k, v] of Object.entries(bv)) out.push(`    --${k}: ${v};`);
  if (mode === "light") {
    for (const f of ["font-sans", "font-serif", "font-mono"]) if (map[f]) out.push(`    --${f}: ${map[f]};`);
  }
  for (const s of SHADOWS) if (map[s]) out.push(`    --${s}: ${map[s]};`);
  for (const c of CHARTS) if (map[c]) out.push(`    --${c}: ${col(map, c, ctx, warnings)};`);
  out.push(`  }`);
  return out.join("\n");
}

// ---------------------------------------------------------------- main
function arg(flag) {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : undefined;
}
const name = arg("--name");
const label = arg("--label") || (name ? name.replace(/(^|-)(\w)/g, (_, d, c) => (d ? " " : "") + c.toUpperCase()).trim() : undefined);
const file = arg("--file");
if (!name) {
  console.error("Usage: node scripts/import-theme.mjs --name <slug> [--label \"Label\"] [--file export.css | stdin]");
  process.exit(1);
}
const css = readFileSync(file || 0, "utf8"); // fd 0 = stdin
const light = parseBlock(css, ":root") || parseBlock(css, `[data-theme="${name}"]`);
const dark = parseBlock(css, ".dark") || parseBlock(css, `[data-theme="${name}"].dark`);
if (!light) { console.error("Could not find a :root { … } (light) block in the input."); process.exit(1); }

const warnings = [];
const blocks = [emit(name, light, "light", warnings)];
if (dark) blocks.push(emit(name, dark, "dark", warnings));
else warnings.push("no .dark block found — dark mode will fall back to the app .dark values");

console.log(`\n  /* ${label} — imported theme (${file || "stdin"}). */`);
console.log(blocks.join("\n"));

// Next steps footer (to stderr so stdout stays a clean paste).
const primaryCh = toChannels(light.primary) || "0 0% 0%";
console.error("\n──────────── next steps ────────────");
console.error(`1) Paste the block(s) above into src/index.css, inside the ALTERNATE PALETTES section.`);
console.error(`2) Add this row to PALETTES in src/components/PaletteToggle.tsx:`);
console.error(`     { name: "${name}", label: "${label}", swatch: "hsl(${primaryCh})" },`);
// Generic/system families never need loading. Match the whole family name (after
// stripping quotes), NOT substrings — else real fonts like "Instrument Serif" or
// "JetBrains Mono" get wrongly skipped because they contain "serif"/"mono".
const GENERIC = new Set([
  "serif", "sans-serif", "monospace", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace",
  "-apple-system", "blinkmacsystemfont", "georgia", "cambria", "times new roman", "times",
  "charter", "courier", "courier new", "menlo", "consolas", "sf mono", "segoe ui", "roboto",
  "arial", "helvetica",
]);
const fonts = ["font-sans", "font-serif", "font-mono"]
  .map((f) => light[f]).filter(Boolean)
  .map((v) => v.split(",")[0].trim().replace(/^['"]|['"]$/g, ""))
  .filter((fam) => !GENERIC.has(fam.toLowerCase()));
if (fonts.length) console.error(`3) Add these web fonts to index.html (skip any already loaded): ${[...new Set(fonts)].join(", ")}`);
else console.error(`3) No non-system fonts to load.`);
if (warnings.length) console.error("\n⚠ warnings:\n" + warnings.map((w) => "  - " + w).join("\n"));
else console.error("\n✓ clean: every color token parsed.");
