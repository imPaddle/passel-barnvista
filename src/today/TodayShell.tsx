import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Bell,
  CheckSquare,
  ChevronDown,
  ClipboardList,
  FileText,
  GraduationCap,
  HelpCircle,
  Menu,
  Monitor,
  PenSquare,
  Plus,
  Receipt,
  Settings,
  Star,
  User,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { cn } from "@/lib/utils";
import {
  activityAlertCount,
  fullName,
  setTodaySite,
  signOut,
  useCurrentPerson,
  useDomain,
  useSession,
  workOrderAlertCount,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { useViewState } from "@/demo/viewState";
import { screenForPath } from "@/demo/screens";
import { TodayFootnote, TodaySelectLanguage } from "./TodayUi";

/** A link target for something that exists today and is outside the prototype. */
const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

interface MenuEntry {
  label: string;
  icon: LucideIcon;
  to: string;
  /** Shown only to roles with the matching permission today. */
  adminOnly?: boolean;
  managerUp?: boolean;
  children?: { label: string; to: string }[];
}

/** Today's side menu, in today's order. Entries outside the prototype open a "Not part of this prototype" page. */
const SIDE_MENU: MenuEntry[] = [
  { label: "Site Dashboard", icon: Monitor, to: "/" },
  { label: "All Assets", icon: Monitor, to: outside("All Assets") },
  { label: "Add New WO", icon: Plus, to: "/work-orders?step=add" },
  {
    label: "Work Orders", icon: ClipboardList, to: "/work-orders",
    children: [
      { label: "View All", to: "/work-orders" },
      { label: "Add New WO", to: "/work-orders?step=add" },
      { label: "Work Orders Grid", to: "/work-orders?step=grid" },
    ],
  },
  { label: "Protocol & Training", icon: PenSquare, to: "/training?step=protocol" },
  {
    label: "Documents", icon: FileText, to: "/sops",
    children: [
      { label: "View All", to: "/sops" },
      { label: "Add New Document", to: outside("Add New Document") },
    ],
  },
  { label: "Testing", icon: GraduationCap, to: "/training?step=testing" },
  { label: "Audits", icon: CheckSquare, to: outside("Audits") },
  { label: "Reports", icon: Receipt, to: "/dashboards?step=reports", managerUp: true },
  { label: "Utility", icon: Wrench, to: outside("Utility"), adminOnly: true },
];

/** A hover / focus menu in the style of the current app (no portal, so it stays inside the Today theme). */
const HoverMenu = ({ trigger, label, children, align = "right" }: { trigger: ReactNode; label: string; children: ReactNode; align?: "left" | "right" }) => (
  <div className="group relative">
    <button
      type="button"
      aria-label={label}
      aria-haspopup="menu"
      className="flex items-center gap-1.5 rounded px-2 py-1.5 text-sm hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
    >
      {trigger}
      <ChevronDown className="h-3 w-3" aria-hidden />
    </button>
    <ul
      role="menu"
      className={cn(
        "invisible absolute top-full z-40 min-w-52 rounded border border-border bg-card py-1 text-sm text-foreground opacity-0 shadow-md transition-opacity motion-reduce:transition-none",
        "group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100",
        align === "right" ? "right-0" : "left-0",
      )}
    >
      {children}
    </ul>
  </div>
);

const menuItem = "block w-full px-3 py-1.5 text-left hover:bg-muted focus-visible:bg-muted focus-visible:outline-none";

/**
 * The Today shell: the current BarnVista chrome, rebuilt for the "before" side
 * of every screen. Purple top bar with the BarnVista wordmark only, the bell
 * with its two counts, the user-name menu, the side menu with today's entries,
 * and the "Current Site:" bar. English only and light only, like the current
 * application. The vendor credit in the footer is replaced by a plain label.
 */
/** Screens whose Today side was checked against the recording of the live application (2026-12-11). */
const CHECKED_PATHS = ["/", "/training", "/training/:id"];

export const TodayShell = ({ children }: { children: ReactNode }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const session = useSession();
  const { embed } = useViewState();
  const location = useLocation();
  const navigate = useNavigate();
  const to = useScreenTo();
  const [asideOpen, setAsideOpen] = useState(false);

  const isAdmin = person.role === "admin";
  const isManagerUp = person.role !== "employee";
  const menu = SIDE_MENU.filter((m) => (!m.adminOnly || isAdmin) && (!m.managerUp || isManagerUp));
  const woAlerts = workOrderAlertCount(state, person.id);
  const activityAlerts = activityAlertCount(state, person);

  const logout = () => {
    signOut();
    navigate(to("/sign-in"));
  };

  const sideMenu = (
    <nav aria-label="Main menu" className="py-2 text-sm">
      {menu.map((entry) => {
        const Icon = entry.icon;
        // An entry that names a step of a walk ("/training?step=testing") is active on that step only.
        const [entryPath, entryQuery] = entry.to.split("?");
        const entryStep = new URLSearchParams(entryQuery ?? "").get("step");
        const active =
          entryPath === location.pathname &&
          !entry.to.startsWith("/not-in-prototype") &&
          (entryStep === null || entryStep === new URLSearchParams(location.search).get("step"));
        return (
          <div key={entry.label}>
            <Link
              to={to(entry.to)}
              onClick={() => setAsideOpen(false)}
              className={cn(
                "flex items-center gap-2.5 border-l-4 px-3 py-2 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none",
                active ? "border-primary font-semibold text-primary" : "border-transparent text-foreground",
              )}
            >
              <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
              {entry.label}
            </Link>
            {entry.children && (
              <ul className="pb-1">
                {entry.children.map((child) => (
                  <li key={child.label}>
                    <Link
                      to={to(child.to)}
                      onClick={() => setAsideOpen(false)}
                      className="block py-1 pl-11 pr-3 text-muted-foreground hover:text-link focus-visible:text-link focus-visible:outline-none"
                    >
                      {child.label}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
      <div className="mt-2 border-t border-border pt-2">
        <Link
          to={to(outside("Support/FAQ"))}
          onClick={() => setAsideOpen(false)}
          className="flex items-center gap-2.5 border-l-4 border-transparent px-3 py-2 hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
        >
          <HelpCircle className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          Support/FAQ
        </Link>
      </div>
    </nav>
  );

  return (
    <div data-view="today" className={cn("min-h-[100dvh] bg-background font-sans text-foreground", !embed && "pt-12")}>
      {/* ---- Top bar ---- */}
      <header className={cn("sticky z-30 flex h-[52px] items-center gap-2 bg-primary px-3 text-primary-foreground", embed ? "top-0" : "top-12")}>
        <button
          type="button"
          aria-label="Menu"
          aria-expanded={asideOpen}
          onClick={() => setAsideOpen((v) => !v)}
          className="rounded p-1.5 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60 lg:hidden"
        >
          <Menu className="h-5 w-5" aria-hidden />
        </button>
        <Link to={to("/")} aria-label="BarnVista" className="rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
          <AppLogo mark="barnvista" tone="onDark" className="h-7" />
        </Link>

        <div className="ml-auto flex items-center gap-1">
          <HoverMenu
            label="Alerts"
            trigger={
              <span className="relative">
                <Bell className="h-5 w-5" aria-hidden />
                {woAlerts + activityAlerts > 0 && (
                  <span className="absolute -right-2 -top-2 min-w-4 rounded-full bg-link px-1 text-center text-[10px] font-semibold leading-4 text-white">
                    {woAlerts + activityAlerts}
                  </span>
                )}
              </span>
            }
          >
            <li role="none">
              <Link role="menuitem" to={to("/alerts")} className={cn(menuItem, "flex items-center gap-2")}>
                <span className="min-w-5 rounded bg-link px-1 text-center text-xs font-semibold text-white">{woAlerts}</span>
                Work Order Alerts
              </Link>
            </li>
            <li role="none">
              <Link role="menuitem" to={to("/training")} className={cn(menuItem, "flex items-center gap-2")}>
                <span className="min-w-5 rounded bg-link px-1 text-center text-xs font-semibold text-white">{activityAlerts}</span>
                Activity Alerts
              </Link>
            </li>
          </HoverMenu>

          <HoverMenu
            label="User menu"
            trigger={
              <>
                <span className="hidden max-w-40 truncate sm:inline">{fullName(person)}</span>
                <User className="h-4 w-4" aria-hidden />
              </>
            }
          >
            <li role="none"><Link role="menuitem" to={to(outside("Favorites"))} className={menuItem}>Favorites</Link></li>
            {isAdmin && <li role="none"><Link role="menuitem" to={to("/dashboards")} className={menuItem}>Admin Dashboard</Link></li>}
            <li role="none"><Link role="menuitem" to={to("/work-orders?step=grid")} className={menuItem}>Work Orders Grid</Link></li>
            <li role="none" className="my-1 border-t border-border" />
            <li role="none"><Link role="menuitem" to={to(outside("Edit Profile"))} className={menuItem}>Edit Profile</Link></li>
            <li role="none"><Link role="menuitem" to={to(outside("Change Password"))} className={menuItem}>Change Password</Link></li>
            <li role="none"><button role="menuitem" type="button" onClick={logout} className={menuItem}>Logout</button></li>
            {isAdmin && <li role="none"><Link role="menuitem" to={to("/people")} className={menuItem}>Manage Users</Link></li>}
            {isAdmin && <li role="none"><Link role="menuitem" to={to(outside("Create New Site"))} className={menuItem}>Create New Site</Link></li>}
            {isAdmin && <li role="none"><Link role="menuitem" to={to(outside("Invoicing"))} className={menuItem}>Invoicing</Link></li>}
          </HoverMenu>
        </div>
      </header>

      <div className="flex">
        {/* ---- Side menu ---- */}
        <aside className={cn("w-56 shrink-0 border-r border-border bg-card lg:block", asideOpen ? "absolute z-20 block min-h-full shadow-lg" : "hidden")}>
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-2.5 text-sm">
            <Star className="h-4 w-4 text-muted-foreground" aria-hidden />
            <Link to={to(outside("Favorites"))} className="hover:text-link focus-visible:text-link focus-visible:outline-none">Favorites</Link>
          </div>
          {sideMenu}
        </aside>

        <main className="min-w-0 flex-1">
          {/* ---- Current Site bar ---- */}
          <div className="flex items-center gap-2 border-b border-border bg-card px-4 py-2.5">
            <label htmlFor="today-current-site" className="shrink-0 text-sm font-semibold">Current Site:</label>
            <select
              id="today-current-site"
              value={session.todaySiteId}
              onChange={(e) => setTodaySite(e.target.value)}
              className="h-9 min-w-0 flex-1 rounded border border-primary bg-card px-2 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
            >
              {state.sites.map((site) => (
                <option key={site.id} value={site.id}>{site.name}</option>
              ))}
            </select>
            <div className="group relative shrink-0 text-foreground">
              <button
                type="button"
                aria-label="Site options"
                aria-haspopup="menu"
                className="flex items-center gap-1 rounded px-2 py-1.5 text-muted-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
              >
                <Settings className="h-4 w-4" aria-hidden />
                <ChevronDown className="h-3 w-3" aria-hidden />
              </button>
              <ul
                role="menu"
                className="invisible absolute right-0 top-full z-20 min-w-48 rounded border border-border bg-card py-1 text-sm opacity-0 shadow-md transition-opacity group-focus-within:visible group-focus-within:opacity-100 group-hover:visible group-hover:opacity-100 motion-reduce:transition-none"
              >
                <li role="none"><Link role="menuitem" to={to(outside("All sites / my sites"))} className={menuItem}>show all sites</Link></li>
                <li role="none" className="my-1 border-t border-border" />
                <li role="none"><Link role="menuitem" to={to(outside("Site map"))} className={menuItem}>view site map</Link></li>
                <li role="none"><Link role="menuitem" to={to(outside("Manage site info"))} className={menuItem}>manage site info</Link></li>
                <li role="none"><Link role="menuitem" to={to(outside("Print site info"))} className={menuItem}>print site info</Link></li>
                <li role="none"><Link role="menuitem" to={to("/work-orders?step=add")} className={menuItem}>add work order</Link></li>
                <li role="none"><Link role="menuitem" to={to("/work-orders")} className={menuItem}>view work orders</Link></li>
                <li role="none"><Link role="menuitem" to={to(outside("All site assets"))} className={menuItem}>view all site assets</Link></li>
                <li role="none"><Link role="menuitem" to={to("/alerts")} className={menuItem}>view site alerts</Link></li>
              </ul>
            </div>
          </div>

          {/* Wide content keeps its width at every screen size and scrolls sideways, as today. */}
          <div className="overflow-x-auto p-4">{children}</div>

          <footer className="px-4 pb-6">
            <div className="rounded border border-border bg-card px-4 py-3 text-center text-sm text-muted-foreground">
              Current BarnVista layout
              <TodaySelectLanguage />
            </div>
            <TodayFootnote checked={CHECKED_PATHS.includes(screenForPath(location.pathname)?.path ?? "")} />
          </footer>
        </main>
      </div>
    </div>
  );
};
