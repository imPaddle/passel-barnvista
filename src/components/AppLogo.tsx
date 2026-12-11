import { cn } from "@/lib/utils";

/**
 * The two marks in this prototype. Both are the official files, used as
 * supplied and never redrawn (see CLAUDE.md > Branding):
 *  - `barnvista`: the BarnVista wordmark (the product). Purple/orange SVG on
 *    light, the white PNG on dark.
 *  - `passel`: the round gold Passel Farms "PF" mark (the client). One file for
 *    both themes; 300 px, so keep it at top-bar / avatar sizes.
 */
const MARKS = {
  barnvista: {
    light: "/brand/barnvista-wordmark.svg",
    dark: "/brand/barnvista-wordmark-white.png",
    alt: "BarnVista",
  },
  passel: {
    light: "/brand/passel-farms-mark.webp",
    dark: "/brand/passel-farms-mark.webp",
    alt: "Passel Farms",
  },
} as const;

export type AppLogoMark = keyof typeof MARKS;

interface AppLogoProps {
  /** Which mark to show. Defaults to the BarnVista wordmark. */
  mark?: AppLogoMark;
  /** Sizing/positioning; pass a height utility (e.g. "h-7") and the image fills it. */
  className?: string;
  /** Override the image (both themes). Defaults to `VITE_APP_LOGO_SRC` for the BarnVista mark, if set. */
  src?: string;
  /** Alt text. Defaults to the mark's name. */
  alt?: string;
  /**
   * Which file to show. `auto` (default) follows the light/dark theme. Use
   * `onDark` when the logo always sits on a dark surface (the purple bar in the
   * Today view, the purple sidebar) and `onLight` for an always-light surface.
   */
  tone?: "auto" | "onLight" | "onDark";
}

const envSrc = import.meta.env.VITE_APP_LOGO_SRC as string | undefined;

/**
 * The brand slot. Renders the light and dark files and lets the theme class pick
 * one, so there is no flash on toggle and no white pill behind the logo.
 */
export const AppLogo = ({ mark = "barnvista", className, src, alt, tone = "auto" }: AppLogoProps) => {
  const m = MARKS[mark];
  const override = src ?? (mark === "barnvista" ? envSrc : undefined);
  const light = override ?? (tone === "onDark" ? m.dark : m.light);
  const dark = override ?? (tone === "onLight" ? m.light : m.dark);
  const label = alt ?? m.alt;

  return (
    <span className={cn("inline-flex shrink-0 items-center justify-center", className)}>
      {light === dark ? (
        <img src={light} alt={label} className="h-full w-auto max-w-full object-contain" />
      ) : (
        <>
          <img src={light} alt={label} className="h-full w-auto max-w-full object-contain dark:hidden" />
          <img src={dark} alt={label} className="hidden h-full w-auto max-w-full object-contain dark:block" />
        </>
      )}
    </span>
  );
};
