import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { Bell, CheckCircle2, CornerUpLeft, HelpCircle, Play, Route, RotateCcw, ThumbsUp } from "lucide-react";
import { ReadOnlyField } from "@/components/Field";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { StepTracker, type TrackerItem } from "@/components/StepTracker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  COMPLETED_STATUS,
  alertsForWorkOrder,
  approveWorkOrder,
  approverFor,
  canApprove,
  fullName,
  getDomain,
  isAwaitingApproval,
  isCompleted,
  isSentBack,
  maintenancePeople,
  personById,
  resubmitWorkOrder,
  restoreWorkOrder,
  sendBackWorkOrder,
  setWorkOrderPriority,
  setWorkOrderStatus,
  siteById,
  trackerSteps,
  updateDomain,
  useCurrentPerson,
  useDomain,
  type WorkOrder,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDate, formatDateTime, useT, type StringKey } from "@/i18n";
import { alertLine } from "../alerts/messages";
import { WorkOrderBadges } from "./WorkOrderParts";

/**
 * One work order: the tracker (Requested -> Approved -> Pending / Open ->
 * Completed, each with who and when), the action that fits where it stands
 * and who is looking, today's fields, the history, and the notifications it
 * has raised.
 */
export const WorkOrderDetail = ({ workOrder: wo, onClose, onOpenDay }: { workOrder: WorkOrder | undefined; onClose: () => void; onOpenDay: (personId: string) => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();

  const [sendingBack, setSendingBack] = useState(false);
  const [note, setNote] = useState("");
  const [assignTo, setAssignTo] = useState("");
  useEffect(() => {
    setSendingBack(false);
    setNote("");
    setAssignTo("");
  }, [wo?.id]);

  if (!wo) return null;

  const site = siteById(state, wo.siteId);
  const who = (id: string | null | undefined) => {
    const p = personById(state, id);
    return p ? fullName(p) : null;
  };
  const approver = approverFor(state, wo);
  const mayApprove = canApprove(state, wo, viewer);
  const awaiting = isAwaitingApproval(wo);
  const sentBack = isSentBack(wo);
  const done = isCompleted(wo);
  const mayWork = viewer.role === "admin" || wo.assignedToId === viewer.id || wo.requestedById === viewer.id;
  const people = maintenancePeople(state);
  const assignee = assignTo || site?.maintenancePrimaryId || people[0]?.id || "";

  const steps: TrackerItem[] = trackerSteps(wo).map((step) => {
    const when = step.at ? formatDateTime(step.at, lang) : null;
    const by = who(step.byId);
    const detail =
      step.key === "requested" ? [by ?? t("wo.tracker.system"), when].filter(Boolean).join(" · ")
        : step.key === "approved"
          ? step.state === "done" ? [by, when].filter(Boolean).join(" · ")
            : step.state === "blocked" ? t("wo.tracker.sentBackBy", { who: by ?? "" })
            : t("wo.tracker.waitingOn", { who: approver ? fullName(approver) : "" })
        : step.key === "inProgress"
          ? step.state === "todo" ? t("wo.tracker.afterApproval")
            : step.status === "Pending" ? t("wo.tracker.pending", { who: who(wo.assignedToId) ?? t("wo.unassigned") })
            : [t("wo.tracker.opened", { who: by ?? who(wo.assignedToId) ?? "" }), when].filter(Boolean).join(" · ")
        : step.state === "done" ? [by, when].filter(Boolean).join(" · ") : wo.estimatedCompletionDate ? t("wo.tracker.estimated", { date: formatDate(wo.estimatedCompletionDate, lang) }) : "";
    const label =
      step.key === "inProgress" && step.status ? `${t("wo.tracker.inProgress")}: ${t(`wo.status.${step.status}` as StringKey)}`
        : step.key === "approved" && step.state === "blocked" ? t("wo.badge.sentBack")
        : t(`wo.tracker.${step.key}` as StringKey);
    return { key: step.key, label, state: step.state, detail };
  });

  const approve = () => {
    updateDomain((s) => approveWorkOrder(s, wo.id, viewer, assignee || null));
    toast.success(t("wo.approved.toast", { who: who(assignee) ?? "" }));
  };
  const sendBack = () => {
    if (note.trim().length < 3) return;
    updateDomain((s) => sendBackWorkOrder(s, wo.id, viewer, note.trim()));
    setSendingBack(false);
    setNote("");
    toast(t("wo.sentBack.toast", { who: who(wo.requestedById) ?? "" }));
  };
  const resubmit = () => {
    if (note.trim().length < 3) return;
    updateDomain((s) => resubmitWorkOrder(s, wo.id, viewer, note.trim()));
    setNote("");
    toast.success(t("wo.resubmitted.toast"));
  };
  const start = () => updateDomain((s) => setWorkOrderStatus(s, wo.id, "Open", viewer));
  const complete = () => {
    const before = wo;
    const alertIds = new Set(getDomain().alerts.map((a) => a.id));
    updateDomain((s) => setWorkOrderStatus(s, wo.id, COMPLETED_STATUS, viewer));
    toast.success(t("wo.completed.toast", { number: wo.number }), {
      description: t("wo.completed.toast.body"),
      duration: 8000,
      action: { label: t("wo.undo"), onClick: () => updateDomain((s) => restoreWorkOrder(s, before, alertIds)) },
    });
    // Close the work order so the list shows it gone and the Undo toast can be reached.
    onClose();
  };
  const reopen = () => updateDomain((s) => setWorkOrderStatus(s, wo.id, "Open", viewer, "Reopened."));

  const alerts = alertsForWorkOrder(state, wo.id).slice(-6).reverse();

  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-3xl overflow-y-auto" data-testid="wo-detail">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2 pr-6">
            <span className="tabular-nums" data-testid="wo-detail-number">{t("wo.detail.title", { number: wo.number })}</span>
            <WorkOrderBadges wo={wo} state={state} />
          </DialogTitle>
          <DialogDescription>
            {wo.issue} · {site?.name}
          </DialogDescription>
        </DialogHeader>

        <StepTracker steps={steps} ariaLabel={t("wo.tracker.aria")} className="rounded-lg border border-border bg-muted/30 p-3" />

        {/* ---- What can happen next ---- */}
        {awaiting && (
          <div className="rounded-lg border border-brand/40 bg-brand/5 p-3" data-testid="wo-approval">
            {mayApprove ? (
              <>
                <p className="text-sm font-medium text-foreground">{t("wo.approval.yours")}</p>
                {sendingBack ? (
                  <div className="mt-2 space-y-2">
                    <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("wo.approval.note.placeholder")} aria-label={t("wo.approval.note.aria")} autoFocus />
                    <div className="flex flex-wrap gap-2">
                      <Button variant="outline" onClick={() => setSendingBack(false)}>{t("wo.cancel")}</Button>
                      <Button onClick={sendBack} disabled={note.trim().length < 3} data-testid="wo-sendback-confirm">{t("wo.approval.sendBack.confirm")}</Button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-2 flex flex-wrap items-end gap-2">
                    <label className="w-full text-xs text-muted-foreground sm:w-auto sm:min-w-56 sm:max-w-xs sm:flex-1">
                      {t("wo.approval.assign")}
                      <Select value={assignee} onValueChange={setAssignTo}>
                        <SelectTrigger className="mt-1" data-testid="wo-assign"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          {people.map((p) => (
                            <SelectItem key={p.id} value={p.id}>
                              {fullName(p)}
                              {p.id === site?.maintenancePrimaryId ? ` · ${t("wo.approval.primary")}` : p.id === site?.maintenanceBackupId ? ` · ${t("wo.approval.backup")}` : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </label>
                    <Button variant="outline" onClick={() => setSendingBack(true)} data-testid="wo-sendback">
                      <CornerUpLeft className="mr-1.5 h-4 w-4" aria-hidden />
                      {t("wo.approval.sendBack")}
                    </Button>
                    <Button onClick={approve} data-testid="wo-approve">
                      <ThumbsUp className="mr-1.5 h-4 w-4" aria-hidden />
                      {t("wo.approval.approve")}
                    </Button>
                  </div>
                )}
              </>
            ) : (
              <p className="text-sm text-foreground" data-testid="wo-approval-waiting">
                {t("wo.approval.waiting", { who: approver ? fullName(approver) : "", site: site?.name ?? "" })}
              </p>
            )}
            <p className="mt-2 flex items-start gap-1.5 text-xs text-muted-foreground" data-testid="wo-approval-question">
              <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>
                <StatusBadge tone="muted" label={t("wo.placeholder")} className="mr-1.5" />
                {t("wo.approval.question")}
              </span>
            </p>
          </div>
        )}

        {sentBack && (
          <div className="rounded-lg border border-warning/40 bg-warning/10 p-3" data-testid="wo-sentback">
            <p className="text-sm font-medium text-foreground">{t("wo.sentBack.title", { who: who(wo.approval.byId) ?? "" })}</p>
            <p className="mt-1 text-sm text-foreground">“{wo.approval.note}”</p>
            {(viewer.id === wo.requestedById || viewer.role !== "employee") && (
              <div className="mt-2 space-y-2">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("wo.sentBack.answer.placeholder")} aria-label={t("wo.sentBack.answer.aria")} />
                <Button onClick={resubmit} disabled={note.trim().length < 3} data-testid="wo-resubmit">{t("wo.sentBack.resubmit")}</Button>
              </div>
            )}
          </div>
        )}

        {!awaiting && !sentBack && !done && (
          <div className="flex flex-wrap items-center gap-2" data-testid="wo-actions">
            {wo.status === "Pending" && mayWork && (
              <Button variant="outline" onClick={start} data-testid="wo-start">
                <Play className="mr-1.5 h-4 w-4" aria-hidden />
                {t("wo.action.start")}
              </Button>
            )}
            {mayWork && (
              <Button onClick={complete} data-testid="wo-complete">
                <CheckCircle2 className="mr-1.5 h-4 w-4" aria-hidden />
                {t("wo.action.complete")}
              </Button>
            )}
            {wo.assignedToId && (
              <Button variant="ghost" onClick={() => onOpenDay(wo.assignedToId!)} data-testid="wo-open-day">
                <Route className="mr-1.5 h-4 w-4" aria-hidden />
                {t("wo.action.day", { who: personById(state, wo.assignedToId)?.firstName ?? "" })}
              </Button>
            )}
            <span className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
              {t("wo.form.priority")}
              <SegmentedSwitch
                ariaLabel={t("wo.form.priority")}
                value={wo.priority}
                onChange={(v) => updateDomain((s) => setWorkOrderPriority(s, wo.id, v, viewer))}
                options={[
                  { value: "Deadline", label: t("wo.priority.deadline") },
                  { value: "Emergency", label: t("wo.priority.emergency") },
                ]}
              />
            </span>
          </div>
        )}

        {done && (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border border-success/40 bg-success/10 p-3" data-testid="wo-archived">
            <p className="min-w-0 flex-1 text-sm text-foreground">
              {t("wo.archived.body", { date: wo.archivedAt ? formatDate(wo.archivedAt, lang, true) : "" })}
            </p>
            {mayWork && (
              <Button variant="outline" size="sm" onClick={reopen} data-testid="wo-reopen">
                <RotateCcw className="mr-1.5 h-4 w-4" aria-hidden />
                {t("wo.action.reopen")}
              </Button>
            )}
          </div>
        )}

        {/* ---- Today's fields ---- */}
        <div>
          <SectionHeader>{t("wo.detail.fields")}</SectionHeader>
          <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <ReadOnlyField label={t("wo.form.site")} value={site?.name ?? ""} />
            <ReadOnlyField label={t("wo.form.area")} value={`${wo.location} · ${wo.area}`} />
            <ReadOnlyField label={t("wo.form.asset")} value={wo.asset} />
            <ReadOnlyField label={t("wo.form.woType")} value={wo.woType} />
            <ReadOnlyField label={t("wo.form.repairType")} value={wo.repairType} />
            <ReadOnlyField label={t("wo.form.priority")} value={t(wo.priority === "Emergency" ? "wo.priority.emergency" : "wo.priority.deadline")} />
            <ReadOnlyField label={t("wo.col.deadline")} value={formatDate(wo.deadlineDate, lang, true)} />
            <ReadOnlyField label={t("wo.col.estimated")} value={wo.estimatedCompletionDate ? formatDate(wo.estimatedCompletionDate, lang, true) : "—"} />
            <ReadOnlyField label={t("wo.col.assigned")} value={who(wo.assignedToId) ?? t("wo.unassigned")} />
            <ReadOnlyField label={t("wo.detail.requestedBy")} value={who(wo.requestedById) ?? "—"} />
            {wo.specialInstructions && <ReadOnlyField label={t("wo.form.instructions")} value={wo.specialInstructions} />}
          </div>
        </div>

        {/* ---- Notifications ---- */}
        <div data-testid="wo-notifications">
          <SectionHeader>{t("wo.detail.notifications")}</SectionHeader>
          {alerts.length === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">{t("wo.detail.notifications.none")}</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {alerts.map((a) => (
                <li key={a.id} className="flex gap-2 rounded-md border border-border p-2 text-sm">
                  <Bell className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block text-foreground">{alertLine(state, a, lang)}</span>
                    <span className="block text-xs text-muted-foreground">
                      {t("wo.detail.notifications.to", { who: who(a.recipientId) ?? "", when: formatDateTime(a.createdAt, lang), channels: a.channels.map((c) => t(`al.channel.${c}` as StringKey)).join(", ") })}
                    </span>
                  </span>
                  {viewer.role === "admin" && (
                    <Link to={to(`/alerts?event=${a.kind}&wo=${wo.id}`)} className="shrink-0 self-center text-xs text-link underline-offset-2 hover:underline" data-testid="wo-alert-compare">
                      {t("wo.detail.notifications.compare")}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-1.5 text-xs text-muted-foreground">
            <StatusBadge tone="muted" label={t("common.simulated")} className="mr-1.5" />
            {t("wo.detail.notifications.note")}
          </p>
        </div>

        {/* ---- History ---- */}
        <div>
          <SectionHeader>{t("wo.detail.history")}</SectionHeader>
          <ol className="mt-2 space-y-1 text-sm">
            {[...wo.statusHistory].reverse().map((h, i) => (
              <li key={`${h.at}-${i}`} className="flex flex-wrap gap-x-2 text-muted-foreground">
                <span className="tabular-nums">{formatDateTime(h.at, lang)}</span>
                <span className="font-medium text-foreground">{t(`wo.status.${h.status}` as StringKey)}</span>
                <span>{who(h.byId) ?? t("wo.tracker.system")}</span>
              </li>
            ))}
          </ol>
        </div>
      </DialogContent>
    </Dialog>
  );
};
