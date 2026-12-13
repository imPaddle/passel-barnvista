import { useOptions } from "@/demo/useOptions";
import { StatusBadge } from "@/components/StatusBadge";
import { isAging, isArchived, isAwaitingApproval, isSentBack, type DemoState, type WorkOrder } from "@/domain";
import { useT, type StringKey } from "@/i18n";
import type { StatusTone } from "@/lib/status";

const STATUS_TONE: Record<string, StatusTone> = { Pending: "warning", Open: "info", Completed: "success" };

/** The badges that say where a work order stands, shared by the list, the detail and the day view. */
export const WorkOrderBadges = ({ wo, state, showStatus = true }: { wo: WorkOrder; state: DemoState; showStatus?: boolean }) => {
  const { t } = useT();
  // Approval is outside the base quote: without it a request is simply Pending.
  const options = useOptions();
  return (
    <span className="flex flex-wrap items-center gap-1">
      {options && isAwaitingApproval(wo) ? <StatusBadge tone="brand" label={t("wo.badge.awaiting")} />
        : options && isSentBack(wo) ? <StatusBadge tone="warning" label={t("wo.badge.sentBack")} />
        : showStatus && <StatusBadge tone={STATUS_TONE[wo.status] ?? "muted"} label={t(`wo.status.${wo.status}` as StringKey)} />}
      {wo.priority === "Emergency" && <StatusBadge tone="destructive" label={t("wo.priority.emergency")} />}
      {isArchived(wo) && <StatusBadge tone="muted" label={t("wo.badge.archived")} />}
      {!isArchived(wo) && isAging(state, wo) && <StatusBadge tone="muted" label={t("wo.badge.aging")} />}
    </span>
  );
};

