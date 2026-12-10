import { cn } from "@/lib/utils";

interface AppLogoProps {
  className?: string;
  /** Image source. Defaults to `VITE_APP_LOGO_SRC`, if set. */
  src?: string;
  /** Alt text / wordmark. Defaults to `VITE_APP_NAME`, then "Prototype". */
  alt?: string;
}

const envSrc = import.meta.env.VITE_APP_LOGO_SRC as string | undefined;
const envName = (import.meta.env.VITE_APP_NAME as string | undefined) ?? "Prototype";

/**
 * The app's brand slot, domain-neutral so the shell carries no product identity.
 * Point it at a logo image via the `src` prop or `VITE_APP_LOGO_SRC`; with no
 * image it falls back to a text wordmark (`alt` / `VITE_APP_NAME`), so a fresh
 * template renders without shipping any asset. In dark mode an image is wrapped
 * in a white pill so a dark-on-transparent logo stays legible; the parent passes
 * a height utility (e.g. "h-10 mx-auto") and the image fills it.
 */
export const AppLogo = ({ className, src = envSrc, alt = envName }: AppLogoProps) => {
  if (!src) {
    return (
      <span
        className={cn(
          "inline-flex items-center justify-center font-semibold tracking-tight text-foreground",
          className
        )}
      >
        {alt}
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center dark:bg-white dark:rounded dark:px-1.5 dark:py-1",
        className
      )}
    >
      <img src={src} alt={alt} className="h-full w-auto object-contain" />
    </span>
  );
};
