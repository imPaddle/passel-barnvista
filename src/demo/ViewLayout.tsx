import { useEffect, useState } from "react";
import { Navigate, Outlet, useLocation, useNavigate } from "react-router-dom";
import { ShieldAlert } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { fullName, useCurrentPerson, useSession } from "@/domain";
import { useT, type StringKey } from "@/i18n";
import { ModernShell } from "@/modern/ModernShell";
import { TodayShell } from "@/today/TodayShell";
import { EmbedBridge, PhoneFrame } from "./PhoneFrame";
import { canReach, landingFor, screenForPath } from "./screens";
import { useScreenTo } from "./screenTo";
import { useViewState, viewSearch } from "./viewState";

const NARROW = "(max-width: 767px)";

/** True on a real small screen, where the Phone frame would be a phone inside a phone. */
const useNarrowViewport = () => {
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => {
    const mql = window.matchMedia(NARROW);
    const onChange = () => setNarrow(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);
  return narrow;
};

/**
 * The layout around every BarnVista screen route. In order, it:
 *  1. writes the two switches into the URL when a link arrived without them;
 *  2. on Phone, renders the phone frame instead of the screen (the frame loads
 *     this same layout with `embed=1`);
 *  3. sends a signed-out visitor to /sign-in;
 *  4. wraps the screen in the Today or the Modernized shell (sign-in has none);
 *  5. on the Modernized side, stops a role from opening a screen it does not have.
 */
export const ViewLayout = () => {
  const { view, device, options, embed, needsCanonical } = useViewState();
  const location = useLocation();
  const navigate = useNavigate();
  const session = useSession();
  const person = useCurrentPerson();
  const narrow = useNarrowViewport();
  const to = useScreenTo();
  const { t } = useT();

  useEffect(() => {
    if (!needsCanonical) return;
    const params = new URLSearchParams(location.search);
    new URLSearchParams(viewSearch(view, device)).forEach((value, key) => params.set(key, value));
    navigate({ pathname: location.pathname, search: `?${params.toString()}` }, { replace: true });
  }, [needsCanonical, location.pathname, location.search, view, device, navigate]);

  // Wait one tick for the URL to carry the switches, so nothing below navigates
  // from an address that is about to be rewritten.
  if (needsCanonical) return null;

  if (!embed && device === "phone" && !narrow) return <PhoneFrame />;

  const bridge = embed ? <EmbedBridge ready /> : null;
  const onSignIn = location.pathname === "/sign-in";

  if (!session.signedIn && !onSignIn) {
    return <Navigate to={{ pathname: "/sign-in", search: viewSearch(view, device) }} replace />;
  }

  if (onSignIn) {
    return (
      <>
        {bridge}
        <Outlet />
      </>
    );
  }

  if (view === "today") {
    return (
      <TodayShell>
        {bridge}
        <Outlet />
      </TodayShell>
    );
  }

  // The role Homes are outside the base quote: with the scope setting off, "/"
  // sends each persona to their first screen (Today's Site Dashboard is untouched).
  if (location.pathname === "/" && !options) {
    return <Navigate to={to(landingFor(person.role, false))} replace />;
  }

  const screen = screenForPath(location.pathname);
  const allowed = !screen || canReach(screen, person.role, person.sopPublisher);

  return (
    <ModernShell>
      {bridge}
      {allowed ? (
        <Outlet />
      ) : (
        <EmptyState
          icon={<ShieldAlert className="h-8 w-8" />}
          title={t("gate.title")}
          message={t(options ? "gate.body" : "gate.body.short", { name: fullName(person), role: t(`role.${person.role}` as StringKey) })}
          action={
            <Button variant="outline" onClick={() => navigate(to("/"))}>
              {t(options ? "placeholder.backHome" : "placeholder.back")}
            </Button>
          }
        />
      )}
    </ModernShell>
  );
};

/** Picks the side of a screen: `<Screen modern={<X />} today={<Y />} />`. */
export const Screen = ({ modern, today }: { modern: React.ReactNode; today: React.ReactNode }) => {
  const { view } = useViewState();
  return <>{view === "today" ? today : modern}</>;
};
