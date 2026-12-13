import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  Check,
  ChevronDown,
  Languages,
  Laptop,
  LayoutGrid,
  MessageSquare,
  Moon,
  Rocket,
  RotateCcw,
  Smartphone,
  Sparkles,
  Sun,
  User,
  UserCog,
} from "lucide-react";
import { useTheme } from "next-themes";
import { toast } from "sonner";
import { AppLogo } from "./AppLogo";
import { ConfirmDialog } from "./ConfirmDialog";
import { PaletteToggle } from "./PaletteToggle";
import { SegmentedSwitch } from "./SegmentedSwitch";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/lib/auth";
import { showInternalNav } from "@/lib/internalNav";
import { cn } from "@/lib/utils";
import {
  fullName,
  PERSONA_IDS,
  resetDemoData,
  setLanguage,
  signInAs,
  useDomain,
  useSession,
  type Lang,
  type PersonaKey,
} from "@/domain";
import { isInternalPath, PERSONAS, screenForPath } from "@/demo/screens";
import { useViewState, viewSearch, type Device, type View } from "@/demo/viewState";
import { WhatChangedPanel } from "@/demo/WhatChangedPanel";
import { translate, type StringKey } from "@/i18n";

const barButton =
  "flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none";

/**
 * The demo bar: the prototype's own fixed strip above every screen, carrying the
 * Passel Farms mark and the presenter's controls:
 *
 *  - Today / Modernized: which side of the current screen renders.
 *  - Laptop / Phone: full width, or the same URL in a 390 px frame (hidden on a
 *    real phone, where the screen is already phone-sized).
 *  - EN / ES: language, Modernized only.
 *  - Demo menu: switch persona, "Show options outside the base quote" (off by
 *    default; kept in the URL as `options=on|off`), Reset demo data, feedback
 *    and internal links.
 *  - What changed: the request items the current Modernized screen answers.
 *
 * Every page renders below it (h-12), so layouts offset their content by `pt-12`.
 * It is not rendered inside the phone frame (`embed=1`).
 */
export const DemoBanner = () => {
  const { theme, setTheme } = useTheme();
  const { user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const state = useDomain();
  const session = useSession();
  const { view, device, options, setView, setDevice, setOptions } = useViewState();
  const [confirmReset, setConfirmReset] = useState(false);
  const [whatChanged, setWhatChanged] = useState(false);

  const onScreen = !isInternalPath(location.pathname);
  const screen = onScreen ? screenForPath(location.pathname) : null;
  const dark = theme === "dark";
  const personaName = (key: PersonaKey) => {
    const person = state.people.find((p) => p.id === PERSONA_IDS[key]);
    return person ? fullName(person) : "";
  };

  const switchPersona = (key: PersonaKey) => {
    signInAs(key);
    // Land on Home so the new role never sits on a screen it cannot reach.
    if (onScreen) navigate({ pathname: "/", search: viewSearch(view, device) });
  };

  const langSwitch = (
    <SegmentedSwitch<Lang>
      ariaLabel="Language"
      value={view === "today" ? "en" : session.lang}
      onChange={setLanguage}
      disabled={view === "today"}
      options={[
        { value: "en", label: "EN", ariaLabel: "English" },
        { value: "es", label: "ES", ariaLabel: "Spanish" },
      ]}
    />
  );

  return (
    <div className="fixed left-0 right-0 top-0 z-50 h-12 border-b border-border bg-card">
      <div className="flex h-full items-center gap-2 px-2 sm:px-4">
        <Link
          to={{ pathname: "/", search: onScreen ? viewSearch(view, device) : "" }}
          aria-label="Home"
          className="flex shrink-0 items-center rounded-full transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none"
        >
          <AppLogo mark="passel" className="h-7" />
        </Link>

        {onScreen ? (
          <>
            <SegmentedSwitch<View>
              ariaLabel="Today or Modernized"
              value={view}
              onChange={setView}
              options={[
                { value: "today", label: "Today" },
                { value: "modern", label: "Modernized" },
              ]}
            />
            <SegmentedSwitch<Device>
              ariaLabel="Laptop or Phone"
              className="hidden md:inline-flex"
              value={device}
              onChange={setDevice}
              options={[
                { value: "laptop", label: <span className="hidden lg:inline">Laptop</span>, icon: <Laptop className="h-3.5 w-3.5" aria-hidden />, ariaLabel: "Laptop" },
                { value: "phone", label: <span className="hidden lg:inline">Phone</span>, icon: <Smartphone className="h-3.5 w-3.5" aria-hidden />, ariaLabel: "Phone" },
              ]}
            />
          </>
        ) : (
          <Link to="/" className={cn(barButton, "text-muted-foreground")}>
            Back to the prototype
          </Link>
        )}

        <div className="ml-auto flex items-center gap-1">
          {onScreen && view === "modern" && screen && (
            <button type="button" onClick={() => setWhatChanged(true)} className={cn(barButton, "hidden md:flex")}>
              <Sparkles className="h-4 w-4 text-gold" aria-hidden />
              <span className="hidden xl:inline">What changed</span>
              <span className="sr-only xl:hidden">What changed</span>
            </button>
          )}

          {onScreen && (
            <span className="hidden md:inline-flex">
              {view === "today" ? (
                <Tooltip>
                  <TooltipTrigger asChild>
                    {/* The span takes the hover so the tooltip shows over a disabled control. */}
                    <span tabIndex={0} className="inline-flex rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40">
                      {langSwitch}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="bottom" className="max-w-56 text-xs">
                    Today's BarnVista is English only. Spanish is on the Modernized side.
                  </TooltipContent>
                </Tooltip>
              ) : (
                langSwitch
              )}
            </span>
          )}

          <DropdownMenu modal={false}>
            <DropdownMenuTrigger className={barButton} aria-label="Demo menu">
              <UserCog className="h-4 w-4" aria-hidden />
              <span className="hidden sm:inline">Demo</span>
              <span className="hidden max-w-28 truncate text-muted-foreground lg:inline">
                · {translate("en", `persona.${session.persona}` as StringKey)}
              </span>
              <ChevronDown className="h-3 w-3 text-muted-foreground" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                View as
              </DropdownMenuLabel>
              {PERSONAS.map(({ key, labelKey, noteKey }) => {
                const active = session.signedIn && session.persona === key;
                return (
                  <DropdownMenuItem key={key} onSelect={() => switchPersona(key)} className="items-start gap-2">
                    <Check className={cn("mt-0.5 h-4 w-4 shrink-0 text-brand", !active && "invisible")} aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-foreground">
                        {translate("en", labelKey as StringKey)}
                        <span className="font-normal text-muted-foreground"> · {personaName(key)}</span>
                      </span>
                      <span className="block text-xs text-muted-foreground">{translate("en", noteKey as StringKey)}</span>
                    </span>
                  </DropdownMenuItem>
                );
              })}

              {/* On a narrow screen the bar has no room for these, so they live here. */}
              {onScreen && (
                <div className="md:hidden">
                  <DropdownMenuSeparator />
                  {view === "modern" && (
                    <DropdownMenuItem onSelect={() => setLanguage(session.lang === "en" ? "es" : "en")} className="gap-2">
                      <Languages className="h-4 w-4" aria-hidden />
                      {session.lang === "en" ? "Switch to Spanish" : "Switch to English"}
                    </DropdownMenuItem>
                  )}
                  {view === "modern" && screen && (
                    <DropdownMenuItem onSelect={() => setWhatChanged(true)} className="gap-2">
                      <Sparkles className="h-4 w-4 text-gold" aria-hidden />
                      What changed
                    </DropdownMenuItem>
                  )}
                </div>
              )}
              {showInternalNav && (
              <div className="sm:hidden">
                <DropdownMenuItem onSelect={() => setTheme(dark ? "light" : "dark")} className="gap-2">
                  {dark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
                  {dark ? "Light theme" : "Dark theme"}
                </DropdownMenuItem>
              </div>
              )}

              {onScreen && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuCheckboxItem
                    checked={options}
                    onCheckedChange={(next) => setOptions(next === true)}
                    onSelect={(event) => event.preventDefault()}
                  >
                    Show options outside the base quote
                  </DropdownMenuCheckboxItem>
                </>
              )}

              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => setConfirmReset(true)} className="gap-2">
                <RotateCcw className="h-4 w-4" aria-hidden />
                Reset demo data
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => navigate("/feedback")} className="gap-2">
                <MessageSquare className="h-4 w-4" aria-hidden />
                Feedback
              </DropdownMenuItem>
              {showInternalNav && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Internal (dev server only)
                  </DropdownMenuLabel>
                  <DropdownMenuItem onSelect={() => navigate("/launcher")} className="gap-2">
                    <Rocket className="h-4 w-4" aria-hidden />
                    Launcher
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => navigate("/catalog")} className="gap-2">
                    <LayoutGrid className="h-4 w-4" aria-hidden />
                    Component catalog
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {showInternalNav && (
            <span className="hidden xl:inline-flex">
              <PaletteToggle />
            </span>
          )}
          {showInternalNav && <button
            type="button"
            onClick={() => setTheme(dark ? "light" : "dark")}
            className={cn(barButton, "hidden sm:flex")}
            aria-label={dark ? "Switch to the light theme" : "Switch to the dark theme"}
          >
            {dark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
          </button>}
          {user && (
            <Link to="/profile" aria-label="Feedback tracker profile" className={barButton}>
              <User className="h-4 w-4" aria-hidden />
            </Link>
          )}
        </div>
      </div>

      <WhatChangedPanel screen={screen} open={whatChanged} onOpenChange={setWhatChanged} options={options} />
      <ConfirmDialog
        open={confirmReset}
        onOpenChange={setConfirmReset}
        title="Reset demo data?"
        description="Every change made in the prototype is discarded and the invented data is generated again, dated from now. Open tabs update on their own."
        confirmLabel="Reset demo data"
        onConfirm={() => {
          resetDemoData();
          toast.success("Demo data reset");
        }}
      />
    </div>
  );
};
