import { useOptions } from "@/demo/useOptions";
import { useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { AlertTriangle, BellRing, Contact, HelpCircle, MailX } from "lucide-react";
import { EmailPreview, PushPreview, TextPreview } from "@/components/alerts/MessagePreviews";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { FilterPill } from "@/components/FilterPill";
import { ProtoLabel } from "@/components/ProtoLabel";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  directoryRows,
  fullName,
  isAging,
  isCompleted,
  maintenancePeople,
  setAgingDays,
  setSiteContact,
  updateDomain,
  useDomain,
  type DirectoryRow,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { useT, type StringKey } from "@/i18n";
import { ALERT_EVENTS, isAlertEvent, modernMessage, sampleFor, todayMessage, type AlertEvent } from "./messages";

type Tab = "preview" | "directory";
const NONE = "none";
/** The six events the request and the call name; a work order update is reachable from a work order's own notifications. */
const PICKABLE: AlertEvent[] = ALERT_EVENTS.filter((e) => e !== "workOrderUpdated");

/**
 * Alerts, Modernized (spec 4.4). Two parts:
 *   - Alert preview: pick an event and see the message as email, text and push
 *     beside what BarnVista sends for the same event today ("the second flip").
 *   - Notification directory: each site's maintenance primary and backup,
 *     edited in place, with a warning where one is missing, and the "aging"
 *     threshold as a setting.
 * Every preview is labelled Simulated: nothing is sent from the prototype.
 */
export const AlertsModern = () => {
  const { t } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const tab: Tab = params.get("tab") === "directory" ? "directory" : "preview";
  const requested = params.get("event");
  // The approval step is outside the base quote, and so is its alert.
  const options = useOptions();
  const event: AlertEvent = isAlertEvent(requested) && (options || requested !== "workOrderApproval") ? requested : options ? "workOrderApproval" : "workOrderNew";
  const workOrderId = params.get("wo");

  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const key of ["tab", "event", "wo"]) {
      const value = key in patch ? patch[key] : params.get(key);
      if (value) next.set(key, value);
    }
    navigate(to(`/alerts?${next.toString()}`));
  };

  return (
    <div>
      <PageHeader title={t("nav.alerts")} subtitle={t("al.subtitle")} />
      <SegmentedSwitch
        size="md"
        ariaLabel={t("al.tabs")}
        value={tab}
        onChange={(v) => go({ tab: v === "preview" ? null : v })}
        options={[
          { value: "preview", label: t("al.tab.preview"), icon: <BellRing className="h-3.5 w-3.5" aria-hidden /> },
          { value: "directory", label: t("al.tab.directory"), icon: <Contact className="h-3.5 w-3.5" aria-hidden /> },
        ]}
        className="mb-4"
      />
      {tab === "preview" ? <Preview event={event} workOrderId={workOrderId} onPick={(e) => go({ event: e, wo: null })} /> : <Directory />}
    </div>
  );
};

// ---- Alert preview -------------------------------------------------------------------

const Preview = ({ event, workOrderId, onPick }: { event: AlertEvent; workOrderId: string | null; onPick: (e: AlertEvent) => void }) => {
  const state = useDomain();
  const { t, lang } = useT();
  const options = useOptions();
  const sample = useMemo(() => sampleFor(state, event, workOrderId), [state, event, workOrderId]);
  const modern = modernMessage(state, sample, lang);
  const today = todayMessage(state, sample);
  const recipient = sample.recipient ? fullName(sample.recipient) : t("al.unassigned");
  const simulated = <ProtoLabel kind="simulated" />;
  const now = new Date();
  const clock = new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { hour: "numeric", minute: "2-digit" }).format(now);
  const longDate = new Intl.DateTimeFormat(lang === "es" ? "es-US" : "en-US", { weekday: "long", month: "long", day: "numeric" }).format(now);

  return (
    <div data-testid="alert-preview" data-event={event}>
      <div className="mb-4 flex flex-wrap items-center gap-2" role="group" aria-label={t("al.event")}>
        {(PICKABLE.includes(event) ? PICKABLE : [...PICKABLE, event]).filter((e) => options || e !== "workOrderApproval").map((e) => (
          <FilterPill key={e} active={e === event} onClick={() => onPick(e)}>
            {t(`al.event.${e}` as StringKey)}
            {e === "workOrderApproval" && ` · ${t("proto.option")}`}
          </FilterPill>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* Today's message for the same event */}
        <section aria-label={t("al.today.title")} data-testid="alert-today">
          <SectionHeader>{t("al.today.title")}</SectionHeader>
          <Card className="mt-2 p-4">
            {today.kind === "none" ? (
              <div className="flex items-start gap-3" data-testid="alert-today-none">
                <MailX className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                <p className="text-sm text-foreground">{t(event === "workOrderAging" ? "al.today.none.aging" : "al.today.none.approval")}</p>
              </div>
            ) : (
              <div lang="en" className="rounded border border-border bg-background p-3 font-mono text-xs leading-relaxed text-foreground" data-testid="alert-today-email">
                <p className="text-muted-foreground">{t("al.today.emailOnly")}</p>
                <p className="mt-1 font-semibold" data-part="subject">Subject: {today.subject}</p>
                {today.rows && (
                  <dl className="mt-2">
                    {today.rows.map(([label, value]) => (
                      <div key={label} className="flex gap-1">
                        <dt className="shrink-0">{label}:</dt>
                        <dd className="min-w-0 break-words">{value}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {today.history && (
                  <div className="mt-2">
                    <p>Status History:</p>
                    {today.history.map((h) => <p key={h} className="break-words pl-2">{h}</p>)}
                  </div>
                )}
                <div className="mt-2" data-part="closing">
                  {today.closing?.map((c) => <p key={c}>{c}</p>)}
                </div>
              </div>
            )}
            <p className="mt-3 text-sm text-muted-foreground">{t(`al.today.note.${today.kind}` as StringKey)}</p>
            <p className="mt-2 text-xs text-muted-foreground">{t("al.today.source")}</p>
          </Card>
        </section>

        {/* The modernized message on each channel */}
        <section aria-label={t("al.modern.title")} data-testid="alert-modern">
          <SectionHeader>{t("al.modern.title")}</SectionHeader>
          <div className="mt-2 space-y-3">
            <EmailPreview
              testId="alert-email"
              label={t("al.channel.email")}
              badge={simulated}
              from={t("al.from")}
              toLabel={t("al.to")}
              to={recipient}
              subject={modern.subject}
              lines={modern.lines}
              action={modern.action}
            />
            <TextPreview
              testId="alert-text"
              label={t("al.channel.text")}
              badge={<ProtoLabel kind="newService" />}
              sender="BarnVista"
              text={modern.text}
            />
            <PushPreview
              testId="alert-push"
              label={t("al.channel.push")}
              badge={<ProtoLabel kind="decision" />}
              clock={clock}
              date={longDate}
              appName="BarnVista"
              when={t("al.push.now")}
              title={modern.pushTitle}
              body={modern.pushBody}
            />
          </div>
          <p className="mt-3 flex items-start gap-1.5 text-xs text-muted-foreground" data-testid="alert-push-note">
            <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
            {t("al.modern.note")}
          </p>
        </section>
      </div>
    </div>
  );
};

// ---- Notification directory ----------------------------------------------------------------

const Directory = () => {
  const state = useDomain();
  const { t } = useT();
  const options = useOptions();
  const rows = directoryRows(state);
  const people = maintenancePeople(state);
  const gaps = rows.filter((r) => r.gap).length;
  const aging = state.workOrders.filter((w) => !isCompleted(w) && isAging(state, w)).length;

  const picker = (row: DirectoryRow, field: "maintenancePrimaryId" | "maintenanceBackupId") => {
    const value = row.site[field];
    return (
      <Select value={value ?? NONE} onValueChange={(v) => updateDomain((s) => setSiteContact(s, row.site.id, field, v === NONE ? null : v))}>
        <SelectTrigger
          className={value ? "min-w-44" : "min-w-44 border-warning text-warning"}
          aria-label={`${t(field === "maintenancePrimaryId" ? "al.dir.primary" : "al.dir.backup")}: ${row.site.name}`}
          data-testid={`dir-${field === "maintenancePrimaryId" ? "primary" : "backup"}-${row.site.id}`}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value={NONE}>{t("al.dir.nobody")}</SelectItem>
          {people.map((p) => <SelectItem key={p.id} value={p.id}>{fullName(p)}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  };

  const columns: DataColumn<DirectoryRow>[] = [
    {
      key: "site", header: t("al.dir.site"),
      cell: (r) => (
        <span className="block">
          <span className="block font-medium text-foreground">{r.site.name}</span>
          <span className="block text-xs text-muted-foreground">{r.site.division}</span>
        </span>
      ),
    },
    { key: "primary", header: t("al.dir.primary"), cell: (r) => picker(r, "maintenancePrimaryId") },
    { key: "backup", header: t("al.dir.backup"), cell: (r) => picker(r, "maintenanceBackupId") },
    {
      key: "status", header: t("al.dir.status"),
      cell: (r) =>
        r.gap ? (
          <span className="inline-flex items-center gap-1.5 text-sm text-warning" data-testid={`dir-gap-${r.site.id}`}>
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden />
            {t((r.gap === "noPrimary" && !options ? "al.dir.gap.noPrimary.base" : `al.dir.gap.${r.gap}`) as StringKey)}
          </span>
        ) : (
          <StatusBadge tone="success" label={t("al.dir.ok")} />
        ),
    },
    {
      key: "open", header: t("al.dir.open"), align: "right", cellClassName: "tabular-nums whitespace-nowrap",
      cell: (r) => (
        <>
          {r.outstanding}
          {r.aging > 0 && <span className="ml-1.5 text-xs text-muted-foreground">({t("al.dir.aging", { n: r.aging })})</span>}
        </>
      ),
    },
  ];

  return (
    <div data-testid="directory">
      <Card className="mb-4 flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
        <label htmlFor="aging-days" className="min-w-0 flex-1 text-sm text-foreground">
          <span className="flex flex-wrap items-center gap-2 font-medium">
            {t("al.dir.aging.label")}
            <ProtoLabel kind="decision" />
          </span>
          <span className="mt-0.5 block text-muted-foreground" data-testid="aging-count">{t("al.dir.aging.help", { n: aging })}</span>
        </label>
        <span className="flex items-center gap-2 text-sm text-muted-foreground">
          <Input
            id="aging-days"
            data-testid="aging-days"
            type="number"
            min={1}
            max={60}
            value={state.settings.agingDays}
            onChange={(e) => updateDomain((s) => setAgingDays(s, Number(e.target.value)))}
            className="w-20 text-right tabular-nums"
          />
          {t("al.dir.aging.unit")}
        </span>
      </Card>
      {gaps > 0 && (
        <p className="mb-3 flex items-center gap-2 text-sm text-warning" role="status" data-testid="dir-gaps">
          <AlertTriangle className="h-4 w-4" aria-hidden />
          {gaps === 1 ? t("al.dir.gaps.one") : t("al.dir.gaps.many", { n: gaps })}
        </p>
      )}
      <DataTable ariaLabel={t("al.tab.directory")} columns={columns} rows={rows} getRowKey={(r) => r.site.id} mobile="stack" minWidth="min-w-[860px]" />
    </div>
  );
};
