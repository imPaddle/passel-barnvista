import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";

// Ban raw Tailwind palette classes so new UI stays on the semantic tokens
// (brand / success / warning / destructive / info / ai / muted / border /
// foreground / …). Matches `<prefix>-<hue>-<shade>` in string and
// template-literal classNames; deliberately ignores black/white, arbitrary
// values (`bg-[#…]`) and hex, so scrims / contrast-rings are unaffected. See
// CLAUDE.md > "Component & theme compliance". Keep the hue list in sync with
// tailwind.
const PALETTE_RE =
  "\\b(bg|text|border|ring|ring-offset|from|via|to|fill|stroke|divide|outline|shadow|accent|caret|decoration|placeholder)-(red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone)-(50|100|200|300|400|500|600|700|800|900|950)\\b";
const PALETTE_MESSAGE =
  "Use a semantic color token (brand, success, warning, destructive, info, ai, muted, border, foreground, …) with cn(), not a raw Tailwind palette class. See CLAUDE.md > Component & theme compliance. For a genuine exception, add `// eslint-disable-next-line no-restricted-syntax` with a one-line reason.";

const noPaletteRule = [
  "error",
  { selector: `Literal[value=/${PALETTE_RE}/]`, message: PALETTE_MESSAGE },
  { selector: `TemplateElement[value.raw=/${PALETTE_RE}/]`, message: PALETTE_MESSAGE },
];

export default tseslint.config(
  { ignores: ["dist"] },
  {
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      ecmaVersion: 2020,
      globals: globals.browser,
    },
    plugins: {
      "react-hooks": reactHooks,
      "react-refresh": reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      "react-refresh/only-export-components": ["warn", { allowConstantExport: true }],
      "@typescript-eslint/no-unused-vars": "off",
      "no-restricted-syntax": noPaletteRule,
    },
  },
);
