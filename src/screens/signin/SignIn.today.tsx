import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { X } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { cn } from "@/lib/utils";
import { signInAs, useCurrentPerson, useSession } from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { useViewState } from "@/demo/viewState";
import { TodayFootnote, todayButton, todayButtonPrimary, todayLink } from "@/today/TodayUi";

/**
 * Sign-in, Today (D3): the "Log in" pop-up over a plain stand-in for the public
 * home page. Fields and links as today: Username, Password, Login, "Forgot your
 * Password?", "Forgot your UserName?", and the maintenance notice panel. Any
 * input signs in as the current persona; nothing typed here is kept or checked.
 */
export const SignInToday = () => {
  const person = useCurrentPerson();
  const session = useSession();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { embed } = useViewState();
  const [open, setOpen] = useState(true);
  const [username, setUsername] = useState(person.username);

  const login = (e: React.FormEvent) => {
    e.preventDefault();
    signInAs(session.persona);
    navigate(to("/"));
  };

  return (
    <div data-view="today" className={cn("min-h-[100dvh] bg-card font-sans text-foreground", !embed && "pt-12")}>
      {/* A plain stand-in for the public home page: only the pop-up matters here. */}
      <header className="flex items-center justify-between gap-4 border-b border-border px-6 py-4">
        <AppLogo mark="barnvista" tone="onLight" className="h-8" />
        <nav aria-label="Public site" className="flex items-center gap-5 text-sm">
          <span className="hidden text-muted-foreground sm:inline">Home</span>
          <span className="hidden text-muted-foreground sm:inline">Request a Demo</span>
          <span className="hidden text-muted-foreground sm:inline">News</span>
          <span className="hidden text-muted-foreground sm:inline">Contact</span>
          <button type="button" onClick={() => setOpen(true)} className={todayButtonPrimary}>Log in</button>
        </nav>
      </header>
      <div className="mx-auto max-w-5xl px-6 py-8">
        <div className="flex min-h-64 items-center justify-center rounded bg-muted p-8 text-center">
          <p className="text-xl text-muted-foreground">Advancing Process, Visibility and Validation</p>
        </div>
        <TodayFootnote />
      </div>

      {open && (
        <div className="fixed inset-0 z-40 flex items-start justify-center bg-black/50 px-4 pt-28">
          <div role="dialog" aria-modal="true" aria-labelledby="today-login-title" className="w-full max-w-sm rounded border border-border bg-card shadow-lg">
            <div className="flex items-center justify-between rounded-t bg-primary px-4 py-2.5 text-primary-foreground">
              <h1 id="today-login-title" className="text-base font-semibold">Log in</h1>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)} className="rounded p-1 hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60">
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            <form onSubmit={login} className="space-y-3 p-4">
              <div>
                <label htmlFor="today-username" className="mb-1 block text-sm font-semibold">Username</label>
                <input
                  id="today-username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  autoComplete="off"
                  className="h-9 w-full rounded border border-border bg-card px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>
              <div>
                <label htmlFor="today-password" className="mb-1 block text-sm font-semibold">Password</label>
                <input
                  id="today-password"
                  type="password"
                  autoComplete="off"
                  className="h-9 w-full rounded border border-border bg-card px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/40"
                />
              </div>
              <div className="flex items-center gap-2">
                <button type="submit" className={todayButtonPrimary}>Login</button>
                <button type="button" onClick={() => setOpen(false)} className={todayButton}>Cancel</button>
              </div>
              <p className="text-sm">
                <span className={todayLink}>Forgot your Password?</span>
                <br />
                <span className={todayLink}>Forgot your UserName?</span>
              </p>
              <div className="rounded border border-border bg-muted p-3 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">Maintenance notice</p>
                <p>Scheduled maintenance notices are shown here.</p>
              </div>
              <p className="border-t border-border pt-2 text-xs text-muted-foreground">
                Prototype: Login signs you in as the persona chosen in the Demo menu. Nothing typed here is checked or kept; do not enter a real password.
              </p>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
