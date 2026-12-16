import { useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ClipboardCheck,
  FileCheck2,
  FileUp,
  GraduationCap,
  Home,
  LogOut,
  MoreHorizontal,
  Users,
  UsersRound,
  Video,
  Wrench,
  type LucideIcon,
  ListChecks,
  Trophy,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { fullName, setLanguage, signOut, siteById, useCurrentPerson, useDomain, type Lang } from "@/domain";
import { NAV_GROUPS, PHONE_TAB_ORDER, navFor, type NavEntry } from "@/demo/screens";
import { useScreenTo } from "@/demo/screenTo";
import { useViewState } from "@/demo/viewState";
import { jobTitleLabel, useT, type StringKey } from "@/i18n";

const ICONS: Record<NavEntry["icon"], LucideIcon> = {
  home: Home,
  training: GraduationCap,
  sops: FileCheck2,
  publish: FileUp,
  team: UsersRound,
  inPerson: ClipboardCheck,
  workOrders: Wrench,
  people: Users,
  schedule: CalendarDays,
  create: Video,
  alerts: Bell,
  dashboards: BarChart3,
  audits: ListChecks,
  rewards: Trophy,
};

/** How many entries the phone tab bar shows before the rest move under "More". */
const TAB_LIMIT = 5;

const initials = (first: string, last: string) => `${first[0] ?? ""}${last[0] ?? ""}`.toUpperCase();

/**
 * The Modernized shell: BarnVista wordmark with the Passel Farms mark, and
 * role-based navigation (see `navFor`). A purple sidebar at laptop width; a top
 * bar and a bottom tab bar at phone width, which is also what the Phone frame
 * shows. Navigation and chrome follow the EN / ES switch.
 */
export const ModernShell = ({ children }: { children: ReactNode }) => {
  const state = useDomain();
  const person = useCurrentPerson();
  const { t, lang } = useT();
  const { embed, options } = useViewState();
  const location = useLocation();
  const navigate = useNavigate();
  const to = useScreenTo();
  const [moreOpen, setMoreOpen] = useState(false);

  const params = new URLSearchParams(location.search);
  const nav = navFor(person.role, person.sopPublisher, options);
  const isActive = (entry: NavEntry) => entry.match(location.pathname, params);
  const site = siteById(state, person.siteId);
  const roleLabel = person.sopPublisher ? t("role.sopPublisher") : t(`role.${person.role}` as StringKey);

  // Phone: the screens used most on the road get a tab; the rest sit under More.
  const rank = (e: NavEntry) => (PHONE_TAB_ORDER.indexOf(e.key) + 1 || 99);
  const tabs = nav.length > TAB_LIMIT ? [...nav].sort((a, b) => rank(a) - rank(b)).slice(0, TAB_LIMIT - 1) : nav;
  const overflow = nav.filter((e) => !tabs.includes(e));
  const groups = NAV_GROUPS.map((g) => ({ ...g, entries: nav.filter((e) => e.group === g.key) })).filter((g) => g.entries.length > 0);
  const overflowActive = overflow.some(isActive);

  const handleSignOut = () => {
    signOut();
    navigate(to("/sign-in"));
  };

  const accountMenu = (
    <DropdownMenuContent align="end" className="w-64">
      <DropdownMenuLabel>
        <span className="block text-sm font-medium text-foreground">{fullName(person)}</span>
        <span className="block text-xs font-normal text-muted-foreground">
          {jobTitleLabel(person.jobTitle, lang)}
          {site ? ` · ${site.name}` : ""}
        </span>
        <span className="mt-0.5 block text-xs font-normal text-muted-foreground">{roleLabel}</span>
      </DropdownMenuLabel>
      <DropdownMenuSeparator />
      <DropdownMenuLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
        {t("shell.language")}
      </DropdownMenuLabel>
      {(["en", "es"] as Lang[]).map((code) => (
        <DropdownMenuItem key={code} onSelect={() => setLanguage(code)} className="gap-2">
          <Check className={cn("h-4 w-4 text-brand", lang !== code && "invisible")} aria-hidden />
          {code === "en" ? "English" : "Español"}
        </DropdownMenuItem>
      ))}
      <DropdownMenuSeparator />
      <DropdownMenuItem onSelect={handleSignOut} className="gap-2">
        <LogOut className="h-4 w-4" aria-hidden />
        {t("shell.signOut")}
      </DropdownMenuItem>
    </DropdownMenuContent>
  );

  return (
    <div className={cn("min-h-[100dvh] bg-background text-foreground", !embed && "pt-12")}>
      {/* ---- Laptop: sidebar ---- */}
      <div
        className={cn(
          "fixed bottom-0 left-0 z-30 hidden w-60 flex-col bg-sidebar text-sidebar-foreground lg:flex",
          embed ? "top-0" : "top-12",
        )}
      >
        <Link
          to={to("/")}
          className="flex items-center gap-3 px-5 pb-4 pt-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sidebar-ring"
        >
          <AppLogo mark="passel" className="h-9" />
          <span className="min-w-0">
            <AppLogo mark="barnvista" tone="onDark" className="h-5 justify-start" />
            <span className="mt-1 block text-[11px] font-medium uppercase tracking-wider text-sidebar-foreground/70">
              {t("shell.for")}
            </span>
          </span>
        </Link>

        <nav aria-label={t("shell.mainNav")} className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
          {groups.map((group) => (
            <div key={group.key} className={cn("space-y-0.5", group.labelKey && "pt-3")}>
              {group.labelKey && (
                <p className="px-3 pb-1 text-[11px] font-medium uppercase tracking-wider text-sidebar-foreground/60">{t(group.labelKey as StringKey)}</p>
              )}
              {group.entries.map((entry) => {
                const Icon = ICONS[entry.icon];
                const active = isActive(entry);
                return (
                  <Link
                    key={entry.key}
                    to={to(entry.to)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors motion-reduce:transition-none",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                      active
                        ? "bg-sidebar-accent text-sidebar-accent-foreground"
                        : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-foreground",
                    )}
                  >
                    <Icon className={cn("h-4 w-4 shrink-0", active && "text-gold")} aria-hidden />
                    <span className="truncate">{t(entry.labelKey as StringKey)}</span>
                    {entry.option && (
                      <span className="ml-auto shrink-0 rounded-full border border-sidebar-foreground/30 px-1.5 text-[10px] font-medium uppercase tracking-wide text-sidebar-foreground/70">
                        {t("proto.option")}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>

        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            aria-label={t("shell.account")}
            className="m-3 flex items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-sidebar-accent/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring motion-reduce:transition-none"
          >
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-semibold text-gold-foreground">
              {initials(person.firstName, person.lastName)}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-sm font-medium">{fullName(person)}</span>
              <span className="block truncate text-xs text-sidebar-foreground/70">{roleLabel}</span>
            </span>
          </DropdownMenuTrigger>
          {accountMenu}
        </DropdownMenu>
      </div>

      {/* ---- Phone and tablet: top bar ---- */}
      <header
        className={cn(
          "sticky z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-card px-4 lg:hidden",
          embed ? "top-0" : "top-12",
        )}
      >
        <Link
          to={to("/")}
          aria-label={`BarnVista ${t("shell.for")}`}
          className="flex min-w-0 items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
        >
          <AppLogo mark="barnvista" className="h-5" />
          <span aria-hidden className="h-6 w-px shrink-0 bg-border" />
          <AppLogo mark="passel" className="h-8" />
        </Link>
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger
            aria-label={t("shell.account")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-sm font-semibold text-gold-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50 focus-visible:ring-offset-2"
          >
            {initials(person.firstName, person.lastName)}
          </DropdownMenuTrigger>
          {accountMenu}
        </DropdownMenu>
      </header>

      <main className="pb-24 lg:pb-0 lg:pl-60">
        <div className="mx-auto max-w-6xl px-4 py-6 md:px-8 md:py-8">{children}</div>
      </main>

      {/* ---- Phone and tablet: bottom tab bar ---- */}
      <nav
        aria-label={t("shell.mainNav")}
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card lg:hidden"
      >
        <ul className="mx-auto flex max-w-xl items-stretch">
          {tabs.map((entry) => {
            const Icon = ICONS[entry.icon];
            const active = isActive(entry);
            return (
              <li key={entry.key} className="min-w-0 flex-1">
                <Link
                  to={to(entry.to)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-16 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium leading-tight transition-colors motion-reduce:transition-none",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/50",
                    active ? "text-brand" : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-5 w-5" aria-hidden />
                  <span className="max-w-full truncate">{t(entry.labelKey as StringKey)}</span>
                </Link>
              </li>
            );
          })}
          {overflow.length > 0 && (
            <li className="min-w-0 flex-1">
              <button
                type="button"
                onClick={() => setMoreOpen(true)}
                className={cn(
                  "flex h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium leading-tight transition-colors motion-reduce:transition-none",
                  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/50",
                  overflowActive ? "text-brand" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <MoreHorizontal className="h-5 w-5" aria-hidden />
                {t("nav.more")}
              </button>
            </li>
          )}
        </ul>
      </nav>

      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl pb-8">
          <SheetHeader className="text-left">
            <SheetTitle>{t("shell.moreTitle")}</SheetTitle>
          </SheetHeader>
          <ul className="mt-3 space-y-1">
            {overflow.map((entry) => {
              const Icon = ICONS[entry.icon];
              const active = isActive(entry);
              return (
                <li key={entry.key}>
                  <Link
                    to={to(entry.to)}
                    onClick={() => setMoreOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-3 rounded-lg px-3 py-3 text-sm font-medium transition-colors motion-reduce:transition-none",
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50",
                      active ? "bg-brand/10 text-brand" : "text-foreground hover:bg-muted",
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" aria-hidden />
                    {t(entry.labelKey as StringKey)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </SheetContent>
      </Sheet>
    </div>
  );
};
