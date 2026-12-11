import { Link, NavLink } from "react-router-dom";
import { LayoutGrid, MessageSquare, Moon, Sun, User } from "lucide-react";
import { useTheme } from "next-themes";
import { AppLogo } from "./AppLogo";
import { PaletteToggle } from "./PaletteToggle";
import { useAuth } from "@/lib/auth";
import { showInternalNav } from "@/lib/internalNav";
import { cn } from "@/lib/utils";

// Feedback resolves to the real tracker when Supabase is configured, and to a
// static preview in demo mode, so the link is always useful. Catalog is internal
// reference material: shown on the dev server, hidden on deployed builds.
const NAV_LINKS = [
  { to: "/catalog", label: "Catalog", icon: LayoutGrid, show: showInternalNav },
  { to: "/feedback", label: "Feedback", icon: MessageSquare, show: true },
].filter((l) => l.show);

const appName = (import.meta.env.VITE_APP_NAME as string | undefined) ?? "BarnVista";

/**
 * The demo bar: the prototype's own fixed top strip, carrying the Passel Farms
 * mark (home link), primary nav, and the theme controls. Chat A adds the
 * Today / Modernized and Laptop / Phone switches and the persona menu here.
 * Every page renders below it (h-12), so layouts offset their content by `pt-12`
 * (see PortalShell / FullScreenPage).
 */
export const DemoBanner = () => {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();

  const toggleTheme = (e: React.MouseEvent) => {
    e.preventDefault();
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-50 h-12 bg-card border-b border-border">
      <div className="relative flex items-center h-full px-3 sm:px-5">
        <Link
          to="/"
          aria-label="Home"
          className="flex items-center rounded-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none"
        >
          <AppLogo mark="passel" className="h-7" />
        </Link>

        <nav className="ml-3 flex items-center gap-1">
          {NAV_LINKS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                cn(
                  "flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none",
                  isActive
                    ? "bg-muted text-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )
              }
            >
              <Icon className="h-4 w-4" />
              <span className="hidden sm:inline">{label}</span>
            </NavLink>
          ))}
        </nav>

        <span className="absolute left-1/2 -translate-x-1/2 hidden text-xs font-medium uppercase tracking-wider text-muted-foreground md:inline">
          {appName} prototype
        </span>

        <div className="ml-auto flex items-center gap-1">
          {showInternalNav && <PaletteToggle />}
          <button
            onClick={toggleTheme}
            className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none"
            aria-label="Toggle theme"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4 text-foreground" />
            ) : (
              <Moon className="h-4 w-4 text-foreground" />
            )}
            <span className="hidden text-xs font-medium text-foreground sm:inline">
              {theme === "dark" ? "Light" : "Dark"}
            </span>
          </button>
          {user && (
            <Link
              to="/profile"
              aria-label="Profile"
              className="flex items-center gap-1.5 px-2 py-1 rounded hover:bg-muted transition-colors motion-reduce:transition-none"
            >
              <User className="h-4 w-4 text-foreground" />
              <span className="hidden sm:inline text-xs font-medium text-foreground max-w-[160px] truncate">
                {user.email}
              </span>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
};
