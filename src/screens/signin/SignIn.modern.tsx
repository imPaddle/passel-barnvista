import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { EmailPreview } from "@/components/alerts/MessagePreviews";
import { AppLogo } from "@/components/AppLogo";
import { Field } from "@/components/Field";
import { ProtoLabel } from "@/components/ProtoLabel";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { PERSONA_IDS, signInAs, useDomain, type PersonaKey } from "@/domain";
import { PERSONAS } from "@/demo/screens";
import { useScreenTo } from "@/demo/screenTo";
import { useViewState } from "@/demo/viewState";
import { useT, type StringKey } from "@/i18n";

/**
 * Sign-in, Modernized: a simulated magic link (the sign-in the delivery backlog
 * assumes; no password is stored). Enter an email, "check your inbox", open
 * the link in the email drawn on the page. Nothing is sent: the email is a
 * drawing, labelled Simulated. The four demo accounts fill the email box; the
 * Demo menu's persona switch stays as the presenter's shortcut.
 */
export const SignInModern = () => {
  const state = useDomain();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { embed } = useViewState();
  const { t } = useT();

  const [email, setEmail] = useState("");
  const [tried, setTried] = useState(false);
  const [sentTo, setSentTo] = useState<PersonaKey | null>(null);

  const accounts = PERSONAS.flatMap(({ key, labelKey }) => {
    const person = state.people.find((p) => p.id === PERSONA_IDS[key]);
    return person ? [{ key, labelKey, person }] : [];
  });
  const match = accounts.find((a) => a.person.email.toLowerCase() === email.trim().toLowerCase());
  const sent = accounts.find((a) => a.key === sentTo);

  const send = (event: FormEvent) => {
    event.preventDefault();
    setTried(true);
    if (match) setSentTo(match.key);
  };

  const openLink = () => {
    if (!sent) return;
    signInAs(sent.key);
    navigate(to("/"));
  };

  return (
    <div className={cn("flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10", !embed && "pt-20")}>
      <div className="w-full max-w-md animate-fade-in motion-reduce:animate-none">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-4">
            <AppLogo mark="barnvista" className="h-7 sm:h-9" />
            <span aria-hidden className="h-9 w-px shrink-0 bg-border" />
            <AppLogo mark="passel" className="h-11 sm:h-12" />
          </div>
          <h1 className="mt-6 text-2xl font-medium tracking-tight text-foreground text-balance">
            {sent ? t("signin.inbox.title") : t("signin.title")}
          </h1>
          <p className="mt-1 max-w-md text-balance text-sm text-muted-foreground" data-testid="signin-subtitle">
            {sent ? t("signin.inbox.sent", { email: sent.person.email }) : t("signin.subtitle")}
          </p>
        </div>

        {sent ? (
          <div className="mt-6 space-y-4 animate-in fade-in slide-in-from-right-2 duration-300 motion-reduce:animate-none" data-testid="signin-inbox">
            <EmailPreview
              testId="signin-mail"
              label={t("signin.inbox.label")}
              badge={<ProtoLabel kind="simulated" />}
              from={t("al.from")}
              toLabel={t("al.to")}
              to={sent.person.email}
              subject={t("signin.mail.subject")}
              lines={[t("signin.mail.hello", { name: sent.person.firstName }), t("signin.mail.body")]}
              action={t("signin.mail.action")}
              onAction={openLink}
            />
            <div className="text-center">
              <Button variant="ghost" size="sm" onClick={() => { setSentTo(null); setTried(false); }} data-testid="signin-other">
                {t("signin.other")}
              </Button>
            </div>
          </div>
        ) : (
          <Card className="mt-6 p-5">
            <form onSubmit={send} noValidate className="space-y-4">
              <Field label={t("signin.email")} htmlFor="signin-email" error={tried && !match ? t("signin.email.error") : undefined}>
                <Input
                  id="signin-email"
                  data-testid="signin-email"
                  type="email"
                  inputMode="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setTried(false); }}
                />
              </Field>
              <Button type="submit" className="w-full" data-testid="signin-send">{t("signin.send")}</Button>
            </form>

            <div className="mt-5 border-t border-border pt-4">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("signin.accounts")}</p>
              <ul className="mt-2 flex flex-wrap gap-2">
                {accounts.map(({ key, labelKey, person }) => (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => { setEmail(person.email); setTried(false); }}
                      aria-pressed={match?.key === key}
                      data-testid="signin-account"
                      data-persona={key}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs font-medium transition-colors motion-reduce:transition-none",
                        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.99]",
                        match?.key === key ? "border-brand bg-brand/10 text-brand" : "border-border text-foreground hover:bg-muted",
                      )}
                    >
                      {t(labelKey as StringKey)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        )}

        <p className="mt-4 text-center text-xs text-muted-foreground">{t("signin.fiction")}</p>
      </div>
    </div>
  );
};
