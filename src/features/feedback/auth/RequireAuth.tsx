import { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { useFeedbackSession } from "./SessionContext";

export const RequireAuth = ({ children }: { children: ReactNode }) => {
  const { session, loading } = useFeedbackSession();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-muted-foreground">
        Loading...
      </div>
    );
  }

  if (!session) {
    const redirectTo = `${location.pathname}${location.search}`;
    return <Navigate to={`/feedback/sign-in?next=${encodeURIComponent(redirectTo)}`} replace />;
  }

  return <>{children}</>;
};
