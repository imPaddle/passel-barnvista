import { StatusBadge } from "@/components/StatusBadge";
import type { StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";
import { useT } from "@/i18n";

/**
 * The prototype's three honesty labels (plan/feasibility.md), one short pill each:
 *  - `newService`: not in BarnVista today; a service the modernization would add.
 *  - `decision`: a rule or option Passel has not confirmed.
 *  - `simulated`: exists today, faked in this prototype.
 *  - `option`: outside the base quote; shown only with the Demo menu's scope setting on.
 * The longer explanation sits in the tooltip, never on the screen.
 */
export type ProtoLabelKind = "newService" | "decision" | "simulated" | "option";

const TONE: Record<ProtoLabelKind, StatusTone> = { newService: "ai", decision: "warning", simulated: "muted", option: "info" };

export const ProtoLabel = ({ kind, className }: { kind: ProtoLabelKind; className?: string }) => {
  const { t } = useT();
  return (
    <span title={t(`proto.${kind}.title`)} className={cn("inline-flex", className)} data-proto={kind}>
      <StatusBadge tone={TONE[kind]} label={t(`proto.${kind}`)} />
    </span>
  );
};

/** The "Option" pill beside an item that is outside the base quote. */
export const OptionLabel = ({ className }: { className?: string }) => <ProtoLabel kind="option" className={className} />;
