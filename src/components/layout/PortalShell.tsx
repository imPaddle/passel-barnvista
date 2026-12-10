import { ReactNode, useState } from "react";
import { NavLink, Link } from "react-router-dom";
import { LogOut, Menu, ChevronLeft, ChevronRight, LucideIcon } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AppLogo } from "@/components/AppLogo";

export interface PortalNavItem {
  name: string;
  href: string;
  icon: LucideIcon;
  end?: boolean;
  /** Unread count shown as a badge on the nav item; hidden when 0/undefined. */
  badge?: number;
}

interface PortalShellProps {
  navItems: PortalNavItem[];
  identityBlock: ReactNode;
  mobileTitle: string;
  /** Tailwind classes for the active nav-item background */
  activeClass?: string;
  signOutHref?: string;
  /** Full-bleed system-message strip rendered above the page content. */
  systemBanner?: ReactNode;
  children: ReactNode;
}

/**
 * Portal shell with responsive nav:
 *  - lg+: fixed left sidebar, collapsible to an icon rail (FP-229). When
 *    collapsed the labels hide (tooltips take over) and the full logo relocates
 *    to a desktop header so it stays in full view.
 *  - < lg: top bar with hamburger → Sheet drawer (always full labels).
 */
export const PortalShell = ({
  navItems,
  identityBlock,
  mobileTitle,
  activeClass = "bg-brand text-brand-foreground",
  signOutHref = "/",
  systemBanner,
  children,
}: PortalShellProps) => {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  const NavList = ({
    onNavigate,
    collapsed = false,
  }: {
    onNavigate?: () => void;
    collapsed?: boolean;
  }) => (
    <nav className={cn("py-4", collapsed ? "space-y-2.5 px-2" : "space-y-1 px-3")}>
      {navItems.map((item) => (
        <NavLink
          key={item.name}
          to={item.href}
          end={item.end ?? false}
          onClick={onNavigate}
          title={collapsed ? item.name : undefined}
          className={({ isActive }) =>
            cn(
              "relative flex items-center rounded-lg text-sm font-medium transition-colors",
              collapsed ? "justify-center px-2 py-2.5" : "gap-3 px-3 py-2",
              isActive
                ? activeClass
                : "text-foreground/80 hover:bg-muted hover:text-foreground"
            )
          }
        >
          <item.icon className="h-4 w-4 flex-shrink-0" />
          {!collapsed && <span className="flex-1">{item.name}</span>}
          {item.badge ? (
            collapsed ? (
              // In the rail there's no room for a count; a dot still flags unread.
              <span
                className="absolute right-1 top-1 h-2 w-2 rounded-full bg-destructive"
                aria-hidden
              />
            ) : (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-semibold tabular-nums text-destructive-foreground">
                {item.badge > 99 ? "99+" : item.badge}
              </span>
            )
          ) : null}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-background pt-12">
      {/* Desktop sidebar. Logo and Sign out stay pinned; the identity block and
          nav share a scroll region so a short viewport can't clip the lower nav
          items (Admin) or trap the footer out of reach. Collapses to an icon rail. */}
      <aside
        className={cn(
          "hidden lg:flex fixed left-0 top-12 bottom-0 z-40 flex-col border-r border-border bg-card transition-[width] duration-200 motion-reduce:transition-none",
          collapsed ? "w-16" : "w-60"
        )}
      >
        <div
          className={cn(
            "flex h-12 flex-shrink-0 items-center",
            collapsed ? "justify-center px-2" : "px-5"
          )}
        >
          {!collapsed && <AppLogo className="h-7" />}
        </div>
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
          {!collapsed && (
            <div className="border-b border-border px-5 py-4">{identityBlock}</div>
          )}
          <NavList collapsed={collapsed} />
        </div>
        {/* Footer. The collapse control is a circular handle sitting on the
            divider line, vertically level with Sign out (FP-229). Being absolute
            it doesn't crowd the row, so Sign out keeps its place in both states. */}
        <div
          className={cn(
            "relative flex flex-shrink-0 items-center border-t border-border p-4",
            collapsed && "justify-center"
          )}
        >
          <Link
            to={signOutHref}
            title={collapsed ? "Sign out" : undefined}
            className={cn(
              "flex items-center text-xs text-muted-foreground hover:text-foreground",
              collapsed ? "justify-center" : "gap-2"
            )}
          >
            <LogOut className="h-3.5 w-3.5" />
            {!collapsed && "Sign out"}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            aria-pressed={collapsed}
            className="absolute -right-3 top-1/2 z-50 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="lg:hidden fixed left-0 right-0 top-12 z-30 h-14 bg-card border-b border-border flex items-center justify-between px-4">
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-72 p-0 flex flex-col">
            <SheetHeader className="flex-shrink-0 px-5 py-4 border-b border-border">
              <SheetTitle className="flex items-center gap-2">
                <AppLogo className="h-6" />
              </SheetTitle>
            </SheetHeader>
            <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
              <div className="px-5 py-4 border-b border-border">{identityBlock}</div>
              <NavList onNavigate={() => setOpen(false)} />
            </div>
            <div className="flex-shrink-0 border-t border-border p-4">
              <Link
                to={signOutHref}
                className="flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
                onClick={() => setOpen(false)}
              >
                <LogOut className="h-3.5 w-3.5" />
                Sign out
              </Link>
            </div>
          </SheetContent>
        </Sheet>
        <span className="text-sm font-semibold text-foreground">{mobileTitle}</span>
        <div className="w-10" />
      </div>

      <main
        className={cn(
          "min-w-0 flex-1 pt-14 lg:pt-0 transition-[padding] duration-200 motion-reduce:transition-none",
          collapsed ? "lg:pl-16" : "lg:pl-60"
        )}
      >
        {/* Collapsed: the rail has no room for the wordmark, so the full logo
            relocates to a desktop header and stays in full view (FP-229). */}
        {collapsed && (
          <div className="hidden lg:flex h-14 items-center border-b border-border bg-card px-6">
            <AppLogo className="h-7" />
          </div>
        )}
        {systemBanner}
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>
    </div>
  );
};
