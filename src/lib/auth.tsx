import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, isSupabaseConfigured } from "./supabase";

/**
 * Whether the app requires sign-in. Off by default so a fresh clone runs in
 * zero-config demo mode; set VITE_REQUIRE_AUTH=true (with Supabase configured)
 * to protect the app behind the login gate. See `authEnabled` for the effective
 * value the gate actually uses.
 */
export const authRequired = import.meta.env.VITE_REQUIRE_AUTH === "true";

/** The gate can only be enforced when there's a backend to sign in against. */
export const authEnabled = authRequired && isSupabaseConfigured;

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Demo mode: no backend to ask, so there's never a session and we're
    // done loading immediately.
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      // On every fresh sign-in, claim any pending feedback invites for this email.
      // Mirrors the new-user trigger for first signups and catches users invited
      // after they already had an auth account.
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
    <AuthContext.Provider value={{ session, user: session?.user ?? null, loading, signOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
};
