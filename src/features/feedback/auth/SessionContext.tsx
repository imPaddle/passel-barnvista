import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "../lib/client";

interface SessionContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export const FeedbackSessionProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // On every fresh sign-in, claim any pending invites for this email.
      // The new-user trigger handles first-ever signups; this catches users
      // who already had an auth account and were invited later.
      if (event === "SIGNED_IN" && next) {
        supabase.schema("feedback").rpc("consume_invites_for_current_user").then(() => {});
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
    };
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <SessionContext.Provider
      value={{ session, user: session?.user ?? null, loading, signOut }}
    >
      {children}
    </SessionContext.Provider>
  );
};

export const useFeedbackSession = () => {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useFeedbackSession must be used inside FeedbackSessionProvider");
  }
  return ctx;
};
