import { useOptions } from "@/demo/useOptions";
import { useNavigate, useSearchParams } from "react-router-dom";
import { MapPinOff } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { useScreenTo } from "@/demo/screenTo";
import { useT } from "@/i18n";
import { TodayCard, todayButton } from "@/today/TodayUi";

/** Menu entries that exist in BarnVista today and are outside the request. */
export const NotInPrototypeModern = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const to = useScreenTo();
  const { t } = useT();
  const options = useOptions();
  return (
    <EmptyState
      icon={<MapPinOff className="h-8 w-8" />}
      title={t("notInPrototype.title")}
      message={t("notInPrototype.body", { item: params.get("item") ?? "This screen" })}
      action={
        <Button variant="outline" onClick={() => navigate(to("/"))}>
          {t(options ? "placeholder.backHome" : "placeholder.back")}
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
