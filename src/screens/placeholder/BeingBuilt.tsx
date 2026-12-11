import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { Construction, MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { PageHeader } from "@/components/PageHeader";
import { StatusBadge } from "@/components/StatusBadge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { showInternalNav } from "@/lib/internalNav";
import { screenForPath } from "@/demo/screens";
import { useScreenTo } from "@/demo/screenTo";
import { useT, type StringKey } from "@/i18n";
import { TodayCard, todayButton } from "@/today/TodayUi";

/**
 * "Being built" placeholders (spec 4.0): every route owned by a later build chat
 * resolves to one of these, in both views, so navigation, roles and the two
 * switches can be tested now. Each build chat replaces its routes' elements in
 * App.tsx with the real screen pair.
 */
export const BeingBuiltModern = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { t } = useT();
  const screen = screenForPath(pathname);
  if (!screen) return null;

  return (
    <>
      <PageHeader
        title={t(screen.titleKey as StringKey)}
        actions={<StatusBadge tone="muted" label={t("placeholder.badge")} />}
      />
      <Card className="flex flex-col items-start gap-4 p-6 sm:flex-row">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand/10 text-brand">
          <Construction className="h-5 w-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <p className="max-w-2xl text-sm text-foreground">{t("placeholder.body")}</p>
          <p className="mt-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("placeholder.replaces")}</p>
          <ul className="mt-1 flex flex-wrap gap-1.5">
            {screen.todayTitles.map((title) => (
              <li key={title}>
                <StatusBadge tone="muted" label={title} />
              </li>
            ))}
          </ul>
          {showInternalNav && <p className="mt-4 text-xs text-muted-foreground">Build chat {screen.chat}</p>}
          <Button variant="outline" className="mt-4" onClick={() => navigate(to("/"))}>
            {t("placeholder.backHome")}
          </Button>
        </div>
      </Card>
    </>
  );
};

export const BeingBuiltToday = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const to = useScreenTo();
  const screen = screenForPath(pathname);
  if (!screen) return null;

  return (
    <TodayCard title={screen.todayTitles[0]}>
      <p className="text-sm">
        Being built. This is where the current {screen.todayTitles.length > 1 ? "screens are" : "screen is"} rebuilt, as {screen.todayTitles.length > 1 ? "they work" : "it works"} today:
      </p>
      <ol className="mt-2 list-decimal pl-6 text-sm">
        {screen.todayTitles.map((title) => (
          <li key={title}>{title}</li>
        ))}
      </ol>
      {showInternalNav && <p className="mt-3 text-xs text-muted-foreground">Build chat {screen.chat}</p>}
      <button type="button" onClick={() => navigate(to("/"))} className={`${todayButton} mt-4`}>
        Site Dashboard
      </button>
    </TodayCard>
  );
};

/** Menu entries that exist in BarnVista today and are outside the request. */
export const NotInPrototypeModern = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { t } = useT();
  return (
    <EmptyState
      icon={<MapPinOff className="h-8 w-8" />}
      title={t("notInPrototype.title")}
      message={t("notInPrototype.body", { item: params.get("item") ?? "This screen" })}
      action={
        <Button variant="outline" onClick={() => navigate(to("/"))}>
          {t("placeholder.backHome")}
        </Button>
      }
    />
  );
};

export const NotInPrototypeToday = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const to = useScreenTo();
  const item = params.get("item") ?? "This screen";
  return (
    <TodayCard title={item}>
      <p className="text-sm font-semibold">Not part of this prototype</p>
      <p className="mt-1 max-w-2xl text-sm">
        {item} exists in BarnVista today and is outside the modernization request, so it is not rebuilt here.
      </p>
      <button type="button" onClick={() => navigate(to("/"))} className={`${todayButton} mt-4`}>
        Site Dashboard
      </button>
    </TodayCard>
  );
};
