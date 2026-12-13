import { useOptions } from "@/demo/useOptions";
import { OptionLabel } from "@/components/ProtoLabel";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import { Archive, Camera, ClipboardList, Plus, Route, Wrench } from "lucide-react";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { Field } from "@/components/Field";
import { FilterPill } from "@/components/FilterPill";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { ProtoLabel } from "@/components/ProtoLabel";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  REPAIR_TYPES,
  WO_TYPES,
  ageInDays,
  approverFor,
  byUrgency,
  createWorkOrder,
  daysPastDue,
  fullName,
  isAging,
  isArchived,
  isAwaitingApproval,
  isPastDue,
  personById,
  searchWorkOrders,
  siteById,
  updateDomain,
  useCurrentPerson,
  useDomain,
  visibleWorkOrders,
  workOrderSiteIds,
  type WorkOrder,
  type WorkOrderPriority,
} from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDate, useT, type StringKey } from "@/i18n";
import { maintenancePeople } from "@/domain";
import { DayView } from "./DayView";
import { WorkOrderBadges } from "./WorkOrderParts";
import { WorkOrderDetail } from "./WorkOrderDetail";

type Tab = "active" | "archived" | "day";
type Facet = "all" | "approval" | "emergency" | "pastDue" | "aging";

const PAGE = 20;
const DAY = 86_400_000;

/**
 * Work orders, Modernized (spec 4.4). The flow Chris Price described on the
 * 12/11 call: the farm manager raises a work order, it is reviewed and
 * approved, its status is tracked (Pending / Open / Completed), and a completed
 * one archives itself. Active and Archived tabs, one search across both, and a
 * "Plan my day" tab for the maintenance team.
 *
 * What is open (a tab, a work order, the add form) lives in the URL, so the
 * laptop window and the phone frame stay on the same thing.
 */
export const WorkOrdersModern = () => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  // Outside the base quote: approval (chip, ordering, "Send for approval") and Plan my day.
  const options = useOptions();
  const requestedTab = params.get("tab");
  const tab: Tab = requestedTab === "archived" || (requestedTab === "day" && options) ? requestedTab : "active";
  const openId = params.get("wo");
  const adding = params.get("add") === "1";

  const [query, setQuery] = useState("");
  const [facetState, setFacet] = useState<Facet>("all");
  const facet: Facet = facetState === "approval" && !options ? "all" : facetState;
  const [showAll, setShowAll] = useState(false);

  /** Navigate within the screen, keeping the other parameters. */
  const go = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams();
    for (const key of ["tab", "wo", "add", "person", "order"]) {
      const value = key in patch ? patch[key] : params.get(key);
      if (value) next.set(key, value);
    }
    navigate(to(`/work-orders?${next.toString()}`));
  };

  useEffect(() => {
    setShowAll(false);
  }, [tab, facet, query, viewer.id]);
  useEffect(() => {
    setFacet("all");
    setQuery("");
  }, [viewer.id]);

  const orders = useMemo(() => visibleWorkOrders(state, viewer), [state, viewer]);
  const active = useMemo(() => orders.filter((w) => !isArchived(w)), [orders]);
  const archived = useMemo(() => orders.filter(isArchived), [orders]);
  const searching = query.trim().length > 0;

  const counts = {
    approval: active.filter(isAwaitingApproval).length,
    emergency: active.filter((w) => w.priority === "Emergency").length,
    pastDue: active.filter((w) => isPastDue(w)).length,
    aging: active.filter((w) => isAging(state, w)).length,
  };

  const rows = useMemo(() => {
    // Search looks across Active and Archived together (request: archived work orders "remain searchable").
    if (searching) return searchWorkOrders(state, orders, query).sort((a, b) => Number(isArchived(a)) - Number(isArchived(b)) || byUrgency(a, b));
    if (tab === "archived") return [...archived].sort((a, b) => (b.archivedAt ?? "").localeCompare(a.archivedAt ?? ""));
    const base =
      facet === "approval" ? active.filter(isAwaitingApproval)
        : facet === "emergency" ? active.filter((w) => w.priority === "Emergency")
        : facet === "pastDue" ? active.filter((w) => isPastDue(w))
        : facet === "aging" ? active.filter((w) => isAging(state, w))
        : active;
    // Requests waiting for approval first, then the most urgent.
    return [...base].sort((a, b) => (options ? Number(isAwaitingApproval(b)) - Number(isAwaitingApproval(a)) : 0) || byUrgency(a, b));
  }, [state, orders, active, archived, tab, facet, query, searching, options]);

  const shown = showAll ? rows : rows.slice(0, PAGE);
  const person = (id: string | null) => {
    const p = personById(state, id);
    return p ? fullName(p) : null;
  };

  const columns: DataColumn<WorkOrder>[] = [
    {
      key: "number", header: t("wo.col.workOrder"),
      cell: (w) => (
        <span className="block min-w-0">
          <span className="block font-medium tabular-nums text-foreground">{w.number}</span>
          <span className="block text-xs text-muted-foreground">{siteById(state, w.siteId)?.name}</span>
        </span>
      ),
    },
    {
      key: "issue", header: t("wo.col.issue"),
      cell: (w) => (
        <span className="block min-w-0">
          <span className="block text-foreground">{w.issue}</span>
          <span className="block text-xs text-muted-foreground">{w.area} · {w.asset}</span>
        </span>
      ),
    },
    {
      key: "status", header: t("wo.col.typeStatus"),
      cell: (w) => (
        <span className="block">
          <span className="block text-xs text-muted-foreground">{w.woType}</span>
          <WorkOrderBadges wo={w} state={state} />
        </span>
      ),
    },
    { key: "deadline", header: t("wo.col.deadline"), cellClassName: "whitespace-nowrap tabular-nums", cell: (w) => formatDate(w.deadlineDate, lang, true) },
    { key: "estimated", header: t("wo.col.estimated"), hideBelow: "lg", cellClassName: "whitespace-nowrap tabular-nums", cell: (w) => (w.estimatedCompletionDate ? formatDate(w.estimatedCompletionDate, lang, true) : "—") },
    { key: "updated", header: t("wo.col.updated"), hideBelow: "lg", cellClassName: "whitespace-nowrap tabular-nums", cell: (w) => formatDate(w.lastUpdated, lang, true) },
    { key: "assigned", header: t("wo.col.assigned"), cell: (w) => person(w.assignedToId) ?? <span className="text-muted-foreground">{t("wo.unassigned")}</span> },
    {
      key: "pastDue", header: t("wo.col.daysPastDue"), align: "right", cellClassName: "tabular-nums",
      cell: (w) => (daysPastDue(w) ? <span className="font-medium text-destructive">{daysPastDue(w)}</span> : <span className="text-muted-foreground">0</span>),
    },
    { key: "age", header: t("wo.col.age"), align: "right", cellClassName: "tabular-nums", cell: (w) => ageInDays(w) },
  ];

  const tabOptions = [
    { value: "active" as const, label: `${t("wo.tab.active")} (${active.length})`, icon: <ClipboardList className="h-3.5 w-3.5" aria-hidden /> },
    { value: "archived" as const, label: `${t("wo.tab.archived")} (${archived.length})`, icon: <Archive className="h-3.5 w-3.5" aria-hidden /> },
    ...(options ? [{ value: "day" as const, label: `${t("wo.tab.day")} · ${t("proto.option")}`, icon: <Route className="h-3.5 w-3.5" aria-hidden /> }] : []),
  ];

  const open = openId ? state.workOrders.find((w) => w.id === openId) : undefined;

  return (
    <div>
      <PageHeader
        title={t("nav.workOrders")}
        subtitle={viewer.role === "admin" ? t("wo.scope.admin", { n: state.sites.length }) : t("wo.scope.manager", { n: workOrderSiteIds(state, viewer).size })}
        actions={
          <Button onClick={() => go({ add: "1", wo: null })} data-testid="wo-add">
            <Plus className="mr-1.5 h-4 w-4" aria-hidden />
            {t("wo.add")}
          </Button>
        }
      />

      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SegmentedSwitch size="md" ariaLabel={t("wo.tabs")} value={tab} onChange={(v) => go({ tab: v === "active" ? null : v, wo: null })} options={tabOptions} className="max-w-full self-start overflow-x-auto" />
        {tab !== "day" && (
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder={t("wo.search.placeholder")}
            ariaLabel={t("wo.search.aria")}
            containerClassName="w-full lg:ml-auto lg:max-w-sm"
          />
        )}
      </div>

      {tab === "day" ? (
        <DayView personId={params.get("person")} order={params.get("order") === "biosecurity" ? "biosecurity" : "priority"} onChange={go} />
      ) : (
        <>
          {searching ? (
            <p className="mb-3 text-sm text-muted-foreground" aria-live="polite" data-testid="wo-search-note">
              {t("wo.search.note", { n: rows.length, archived: rows.filter(isArchived).length })}
            </p>
          ) : tab === "active" ? (
            <div className="mb-3 flex flex-wrap items-center gap-2" role="group" aria-label={t("wo.facets")}>
              <FilterPill active={facet === "all"} onClick={() => setFacet("all")} count={active.length}>{t("wo.facet.all")}</FilterPill>
              {options && <FilterPill active={facet === "approval"} onClick={() => setFacet("approval")} count={counts.approval}>{t("wo.facet.approval")} · {t("proto.option")}</FilterPill>}
              <FilterPill active={facet === "emergency"} onClick={() => setFacet("emergency")} count={counts.emergency}>{t("wo.facet.emergency")}</FilterPill>
              <FilterPill active={facet === "pastDue"} onClick={() => setFacet("pastDue")} count={counts.pastDue}>{t("wo.facet.pastDue")}</FilterPill>
              <FilterPill active={facet === "aging"} onClick={() => setFacet("aging")} count={counts.aging} title={t("wo.facet.aging.title", { n: state.settings.agingDays })}>{t("wo.facet.aging")}</FilterPill>
            </div>
          ) : null}

          <DataTable
            ariaLabel={t("nav.workOrders")}
            columns={columns}
            rows={shown}
            getRowKey={(w) => w.id}
            onRowClick={(w) => go({ wo: w.id, add: null })}
            className="hidden md:block"
            minWidth="min-w-[980px]"
            empty={searching ? t("wo.empty.search", { q: query.trim() }) : tab === "archived" ? t("wo.empty.archived") : t("wo.empty.active")}
          />

          {/* Phone: one compact card per work order */}
          <ul className="space-y-2 md:hidden" data-testid="wo-cards">
            {shown.length === 0 && (
              <li className="rounded-lg border border-border bg-card px-4 py-10 text-center text-sm text-muted-foreground">
                {searching ? t("wo.empty.search", { q: query.trim() }) : tab === "archived" ? t("wo.empty.archived") : t("wo.empty.active")}
              </li>
            )}
            {shown.map((w) => (
              <li key={w.id}>
                <button
                  type="button"
                  onClick={() => go({ wo: w.id, add: null })}
                  data-testid="wo-card"
                  data-number={w.number}
                  className="w-full rounded-lg border border-border bg-card p-3 text-left shadow-sm transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 active:scale-[0.99] motion-reduce:transition-none"
                >
                  <span className="flex items-start gap-2">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-foreground">{w.issue}</span>
                      <span className="block text-xs text-muted-foreground">
                        <span className="tabular-nums">{w.number}</span> · {siteById(state, w.siteId)?.name} · {w.area}
                      </span>
                    </span>
                    <WorkOrderBadges wo={w} state={state} />
                  </span>
                  <span className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
                    <span className="tabular-nums">{t("wo.col.deadline")}: {formatDate(w.deadlineDate, lang)}</span>
                    <span>{person(w.assignedToId) ?? t("wo.unassigned")}</span>
                    {daysPastDue(w) > 0 && <span className="font-medium tabular-nums text-destructive">{(daysPastDue(w) === 1 ? t("wo.day.pastDue.one") : t("wo.day.pastDue", { n: daysPastDue(w) }))}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {rows.length > PAGE && !showAll && (
            <div className="mt-2 text-center">
              <Button variant="ghost" size="sm" onClick={() => setShowAll(true)} data-testid="wo-show-all">{t("wo.showAll", { n: rows.length })}</Button>
            </div>
          )}
        </>
      )}

      <WorkOrderDetail workOrder={open} onClose={() => go({ wo: null })} onOpenDay={(personId) => go({ tab: "day", person: personId, wo: null })} />
      <AddWorkOrder open={adding} onClose={() => go({ add: null })} onCreated={(id) => go({ add: null, wo: id, tab: null })} />
    </div>
  );
};

// ---------------------------------------------------------------------------
// Add work order
// ---------------------------------------------------------------------------

const dateInput = (ms: number) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/**
 * Add work order: today's fields in a shorter form, written for a phone. The
 * site list is the viewer's own sites; Responsible Party and Assigned To are
 * not asked for (the requester is recorded, and the assignee is set when the
 * request is approved).
 */
const AddWorkOrder = ({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();
  const to = useScreenTo();

  const sites = useMemo(() => {
    const ids = workOrderSiteIds(state, viewer);
    return state.sites.filter((s) => ids.has(s.id) && s.locations.length > 0);
  }, [state, viewer]);

  const blank = () => ({
    siteId: (sites.find((s) => s.id === viewer.siteId && s.siteType !== "Office") ?? sites.find((s) => s.siteType !== "Office") ?? sites[0])?.id ?? "",
    location: "",
    area: "",
    asset: "",
    issue: "",
    woType: WO_TYPES[0] as string,
    repairType: "",
    priority: "Deadline" as WorkOrderPriority,
    deadline: dateInput(Date.now() + 14 * DAY),
    specialInstructions: "",
    photo: false,
    assignedToId: "",
  });
  const [form, setForm] = useState(blank);
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (open) {
      setForm(blank());
      setTried(false);
    }
    // Reset only when the form opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const site = siteById(state, form.siteId);
  const location = site?.locations.find((l) => l.name === form.location) ?? site?.locations[0];
  const area = location?.areas.find((a) => a.name === form.area) ?? location?.areas[0];
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const missing = {
    issue: form.issue.trim().length < 3,
    repairType: !form.repairType,
    deadline: !form.deadline,
  };
  const approver = site ? approverFor(state, { siteId: site.id } as WorkOrder) : undefined;
  // Base quote: no approval. The work order is live when added and carries today's Assigned To field.
  const options = useOptions();
  const people = useMemo(() => maintenancePeople(state), [state]);
  const assignee = form.assignedToId || site?.maintenancePrimaryId || site?.maintenanceBackupId || people[0]?.id || "";

  const submit = () => {
    setTried(true);
    if (!site || !location || !area || missing.issue || missing.repairType || missing.deadline) return;
    let id = "";
    updateDomain((s) => {
      const result = createWorkOrder(
        s,
        {
          siteId: site.id,
          location: location.name,
          area: area.name,
          asset: form.asset.trim() || t("wo.form.asset.none"),
          issue: form.issue.trim(),
          woType: form.woType,
          repairType: form.repairType,
          priority: form.priority,
          deadlineDate: new Date(`${form.deadline}T17:00:00`).toISOString(),
          specialInstructions: form.specialInstructions.trim() || undefined,
          ...(options ? {} : { live: true, assignedToId: assignee || null }),
        },
        viewer,
      );
      id = result.id;
      return result.state;
    });
    toast.success(options ? t("wo.created.toast", { who: approver ? fullName(approver) : "" }) : t("wo.added.toast"));
    onCreated(id);
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto" data-testid="wo-add-dialog">
        <DialogHeader>
          <DialogTitle>{t("wo.add")}</DialogTitle>
          <DialogDescription className={options ? undefined : "sr-only"}>{options ? t("wo.form.intro") : t("wo.add")}</DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("wo.form.site")} htmlFor="wo-site">
            <Select value={form.siteId} onValueChange={(v) => setForm((f) => ({ ...f, siteId: v, location: "", area: "" }))}>
              <SelectTrigger id="wo-site" data-testid="wo-site"><SelectValue /></SelectTrigger>
              <SelectContent>
                {sites.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("wo.form.area")} htmlFor="wo-area">
            <Select
              value={location && area ? `${location.name}|${area.name}` : ""}
              onValueChange={(v) => {
                const [l, a] = v.split("|");
                setForm((f) => ({ ...f, location: l, area: a }));
              }}
            >
              <SelectTrigger id="wo-area"><SelectValue /></SelectTrigger>
              <SelectContent>
                {site?.locations.flatMap((l) => l.areas.map((a) => (
                  <SelectItem key={`${l.name}|${a.name}`} value={`${l.name}|${a.name}`}>{l.name} · {a.name}</SelectItem>
                )))}
              </SelectContent>
            </Select>
          </Field>

          <Field label={t("wo.form.issue")} htmlFor="wo-issue" wide className="sm:col-span-2" error={tried && missing.issue ? t("wo.form.issue.error") : undefined}>
            <Textarea id="wo-issue" data-testid="wo-issue" rows={2} value={form.issue} onChange={(e) => set("issue", e.target.value)} placeholder={t("wo.form.issue.placeholder")} />
          </Field>

          <Field label={t("wo.form.asset")} htmlFor="wo-asset" help={t("wo.form.asset.help")}>
            <Input id="wo-asset" value={form.asset} onChange={(e) => set("asset", e.target.value)} />
          </Field>
          <Field label={t("wo.form.repairType")} htmlFor="wo-repair" error={tried && missing.repairType ? t("wo.form.repairType.error") : undefined}>
            <Select value={form.repairType} onValueChange={(v) => set("repairType", v)}>
              <SelectTrigger id="wo-repair" data-testid="wo-repair"><SelectValue placeholder={t("wo.form.choose")} /></SelectTrigger>
              <SelectContent>
                {REPAIR_TYPES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>

          <Field label={t("wo.form.woType")} htmlFor="wo-type">
            <Select value={form.woType} onValueChange={(v) => set("woType", v)}>
              <SelectTrigger id="wo-type"><SelectValue /></SelectTrigger>
              <SelectContent>
                {WO_TYPES.map((w) => <SelectItem key={w} value={w}>{w}</SelectItem>)}
              </SelectContent>
            </Select>
          </Field>
          <Field label={t("wo.form.priority")}>
            <SegmentedSwitch
              size="md"
              ariaLabel={t("wo.form.priority")}
              value={form.priority}
              onChange={(v) => setForm((f) => ({ ...f, priority: v, deadline: dateInput(Date.now() + (v === "Emergency" ? 1 : 14) * DAY) }))}
              options={[
                { value: "Deadline", label: t("wo.priority.deadline") },
                { value: "Emergency", label: t("wo.priority.emergency") },
              ]}
            />
          </Field>

          <Field label={t("wo.form.deadline")} htmlFor="wo-deadline" error={tried && missing.deadline ? t("wo.form.deadline.error") : undefined}>
            <Input id="wo-deadline" type="date" value={form.deadline} min={dateInput(Date.now())} onChange={(e) => set("deadline", e.target.value)} />
          </Field>
          <Field label={t("wo.form.photo")}>
            <Button type="button" variant="outline" onClick={() => set("photo", !form.photo)} aria-pressed={form.photo} className="justify-start">
              <Camera className="mr-1.5 h-4 w-4" aria-hidden />
              {form.photo ? t("wo.form.photo.added") : t("wo.form.photo.add")}
              <ProtoLabel kind="simulated" className="ml-2" />
            </Button>
          </Field>

          {!options && (
            <Field label={t("wo.col.assigned")} htmlFor="wo-assigned" wide className="sm:col-span-2">
              <Select value={assignee} onValueChange={(v) => set("assignedToId", v)}>
                <SelectTrigger id="wo-assigned" data-testid="wo-assigned"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {people.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {fullName(p)}
                      {p.id === site?.maintenancePrimaryId ? ` · ${t("wo.approval.primary")}` : p.id === site?.maintenanceBackupId ? ` · ${t("wo.approval.backup")}` : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          )}

          <Field label={t("wo.form.instructions")} htmlFor="wo-notes" wide className="sm:col-span-2">
            <Textarea id="wo-notes" rows={2} value={form.specialInstructions} onChange={(e) => set("specialInstructions", e.target.value)} />
          </Field>
        </div>

        {options && <div className="rounded-lg border border-dashed border-border bg-muted/40 p-3 text-sm" data-testid="wo-form-next" data-option>
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <Wrench className="h-4 w-4 text-brand" aria-hidden />
            {t("wo.form.next.title")}
          </p>
          <p className="mt-1 text-muted-foreground">
            {t("wo.form.next.body", { who: approver ? fullName(approver) : t("wo.unassigned"), site: site?.name ?? "", date: form.deadline ? formatDate(new Date(`${form.deadline}T12:00:00`), lang) : "" })}{" "}
            {viewer.role === "admin" && <Link to={to("/alerts?event=workOrderApproval")} className="text-link underline-offset-2 hover:underline">{t("wo.form.next.preview")}</Link>}
          </p>
          <OptionLabel className="mt-2" />
        </div>}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose}>{t("wo.cancel")}</Button>
          <Button onClick={submit} data-testid="wo-submit">{options ? t("wo.form.submit") : t("wo.add")}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
