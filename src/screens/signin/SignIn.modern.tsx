import { useNavigate } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { SelectTile } from "@/components/SelectTile";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { fullName, PERSONA_IDS, signInAs, siteById, useDomain, type PersonaKey } from "@/domain";
import { PERSONAS } from "@/demo/screens";
import { useScreenTo } from "@/demo/screenTo";
import { useViewState } from "@/demo/viewState";
import { jobTitleLabel, useT, type StringKey } from "@/i18n";

/**
 * Sign-in, Modernized (D3): a branded page with the four demo accounts. One
 * click signs in; there is no real sign-in in the prototype, and the page says
 * so. The real build would use Passel's own sign-in (plan Question 26).
 */
export const SignInModern = () => {
  const state = useDomain();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { embed } = useViewState();
  const { t, lang } = useT();

  const pick = (key: PersonaKey) => {
    signInAs(key);
    navigate(to("/"));
  };

  return (
    <div className={cn("flex min-h-[100dvh] items-center justify-center bg-background px-4 py-10", !embed && "pt-20")}>
      <div className="w-full max-w-xl animate-fade-in motion-reduce:animate-none">
        <div className="flex flex-col items-center text-center">
          <div className="flex items-center gap-4">
            <AppLogo mark="barnvista" className="h-7 sm:h-9" />
            <span aria-hidden className="h-9 w-px shrink-0 bg-border" />
            <AppLogo mark="passel" className="h-11 sm:h-12" />
          </div>
          <h1 className="mt-6 text-2xl font-medium tracking-tight text-foreground text-balance">{t("signin.title")}</h1>
          <p className="mt-1 max-w-md text-balance text-sm text-muted-foreground">{t("signin.subtitle")}</p>
        </div>

        <Card className="mt-6 p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-medium text-foreground">{t("signin.demo")}</h2>
            <StatusBadge tone="warning" label={t("common.prototype")} />
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("signin.demoNote")}</p>

          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {PERSONAS.map(({ key, labelKey, noteKey }) => {
              const person = state.people.find((p) => p.id === PERSONA_IDS[key]);
              if (!person) return null;
              const site = siteById(state, person.siteId);
              return (
                <li key={key}>
                  <SelectTile
                    onClick={() => pick(key)}
                    aria-label={`${t("signin.signInAs")} ${fullName(person)}, ${t(labelKey as StringKey)}`}
                    className="flex h-full w-full flex-col gap-2 bg-card"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <StatusBadge tone="brand" label={t(labelKey as StringKey)} />
                      <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-foreground">{fullName(person)}</span>
                      <span className="block text-xs text-muted-foreground">
                        {jobTitleLabel(person.jobTitle, lang)}
                        {site ? ` · ${site.name}` : ""}
                      </span>
                    </span>
                    <span className="text-xs text-muted-foreground">{t(noteKey as StringKey)}</span>
                  </SelectTile>
                </li>
              );
            })}
          </ul>
        </Card>

        <p className="mt-4 text-center text-xs text-muted-foreground">{t("signin.fiction")}</p>
      </div>
    </div>
  );
};
