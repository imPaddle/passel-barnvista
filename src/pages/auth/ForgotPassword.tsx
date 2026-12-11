import { useState } from "react";
import { Link } from "react-router-dom";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { AppLogo } from "@/components/AppLogo";
import { supabase } from "@/lib/supabase";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (resetError) {
      setError(resetError.message);
      setSubmitting(false);
      return;
    }
    setSent(true);
    setSubmitting(false);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-8">
      <Card className="w-full max-w-md">
        <CardContent className="p-8">
          <div className="flex flex-col items-center text-center space-y-6">
            <AppLogo className="h-7 max-w-full" />
            {sent ? (
              <>
                <h1 className="text-lg font-semibold">Check your email</h1>
                <p className="text-sm text-muted-foreground">
                  If an account exists for <span className="text-foreground">{email}</span>, a reset
                  link is on its way.
                </p>
                <Link to="/login" className="text-sm underline">
                  Back to sign in
                </Link>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <h1 className="text-lg font-semibold">Reset your password</h1>
                  <p className="text-sm text-muted-foreground">
                    We'll email you a link to set a new password.
                  </p>
                </div>
                <form onSubmit={handleSubmit} className="w-full space-y-4 text-left">
                  <div className="space-y-2">
                    <Label htmlFor="email">Email</Label>
                    <Input
                      id="email"
                      type="email"
                      required
                      autoFocus
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      disabled={submitting}
                    />
                  </div>
                  {error && <p className="text-sm text-destructive">{error}</p>}
                  <Button type="submit" className="w-full" disabled={submitting}>
                    {submitting ? "Sending..." : "Send reset link"}
                  </Button>
                </form>
                <Link to="/login" className="text-xs text-muted-foreground hover:text-foreground">
                  Back to sign in
                </Link>
              </>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default ForgotPassword;
