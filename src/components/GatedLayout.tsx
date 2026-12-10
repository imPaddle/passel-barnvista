import { Navigate, Outlet, useLocation } from "react-router-dom";
import { DemoBanner } from "@/components/DemoBanner";
import { FeedbackWidget } from "@/features/feedback";
import { useAuth, authEnabled } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";

/**
 * The app layout: the top chrome, the (optional) floating feedback widget, and
 * the routed page.
 *
 * Auth is optional. In the default zero-config demo mode (`authEnabled` false)
 * every page is open. Set VITE_REQUIRE_AUTH=true with Supabase configured to
 * turn this into a real gate that redirects to /login without a session. The
 * feedback widget only mounts when there's a backend to store issues in.
 *
 * Add your own React context providers around <Outlet /> here as the prototype
 * grows (this is where an app mounts its domain state providers).
 */
export const GatedLayout = () => {
  const { session, loading } = useAuth();
  const location = useLocation();

  if (authEnabled && loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (authEnabled && !session) {
    const redirectTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/login?next=${encodeURIComponent(redirectTo)}`} replace />;
  }

  return (
    <>
      <DemoBanner />
      {isSupabaseConfigured && <FeedbackWidget />}
      <Outlet />
    </>
  );
};
