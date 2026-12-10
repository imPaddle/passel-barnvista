import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { supabase } from "../lib/client";
import { useFeedbackSession } from "../auth/SessionContext";
import { feedbackConfig } from "../feedback.config";

type Status = "idle" | "sending" | "sent" | "error";

export const SignIn = () => {
  const { session, signOut } = useFeedbackSession();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const next = params.get("next") || "/feedback";

  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (session && status === "idle") {
      navigate(next, { replace: true });
    }
  }, [session, status, next, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    setStatus("sending");
    setErrorMessage(null);

    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}${next}`,
      },
    });

    if (error) {
      setStatus("error");
      setErrorMessage(error.message);
      return;
    }
    setStatus("sent");
  };

  if (session) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-8 pt-20">
        <Card className="w-full max-w-md">
          <CardContent className="p-8 space-y-4 text-center">
            <p className="text-sm text-muted-foreground">
              You are signed in as <span className="text-foreground">{session.user.email}</span>.
            </p>
            <div className="flex flex-col gap-2">
              <Link to={next}>
                <Button className="w-full">Continue</Button>
              </Link>
              <Button variant="ghost" onClick={signOut}>
                Sign out
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-8 pt-20">
      <Card className="w-full max-w-md">
        <CardContent className="p-8 space-y-6">
          <div className="space-y-1 text-center">
            <h1 className="text-xl font-semibold tracking-tight">{feedbackConfig.signInTitle}</h1>
            <p className="text-sm text-muted-foreground">{feedbackConfig.signInSubtitle}</p>
          </div>

          {status === "sent" ? (
            <div className="space-y-3 text-center">
              <p className="text-sm">
                Check <span className="text-foreground">{email}</span> for a sign-in link.
              </p>
              <p className="text-xs text-muted-foreground">
                You can close this tab. The link will return you here.
              </p>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setStatus("idle");
                  setEmail("");
                }}
              >
                Use a different email
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  autoFocus
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={status === "sending"}
                />
              </div>
              {status === "error" && errorMessage && (
                <p className="text-sm text-destructive">{errorMessage}</p>
              )}
              <Button type="submit" className="w-full" disabled={status === "sending"}>
                {status === "sending" ? "Sending link..." : "Send sign-in link"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
