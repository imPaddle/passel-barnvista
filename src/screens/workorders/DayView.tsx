import { useMemo } from "react";
import { AlertTriangle, HelpCircle, MapPin, ShieldCheck } from "lucide-react";
import { EmptyState } from "@/components/EmptyState";
import { SegmentedSwitch } from "@/components/SegmentedSwitch";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { dayPlan, dayViewPeople, daysPastDue, fullName, useCurrentPerson, useDomain, type DayOrder } from "@/domain";
import { formatDate, useT } from "@/i18n";
import { cn } from "@/lib/utils";
import { WorkOrderBadges } from "./WorkOrderParts";

/**
 * "Plan my day" (spec 4.4): one maintenance person's open work, grouped into
 * stops by site and ordered by priority, with a flag wherever going from one
 * site to the next breaks a biosecurity movement limit. The second order shows
 * the other side of the trade: no broken moves, and which emergencies wait.
 *
 * THE RULE IS INVENTED (site health tiers and a downtime between them) and is
 * labelled as a placeholder with the question for Passel beside it (plan
 * Question 27). Chris Price: the team is "on the road all day, every day", so
 * this is laid out for a phone first.
 */
export const DayView = ({ personId, order, onChange }: { personId: string | null; order: DayOrder; onChange: (patch: Record<string, string | null>) => void }) => {
  const state = useDomain();
  const viewer = useCurrentPerson();
  const { t, lang } = useT();

  const people = useMemo(() => dayViewPeople(state), [state]);
  // The viewer's own day when they are on the maintenance team; otherwise the person with the most to weigh.
  const fallback = people.find((p) => p.person.id === viewer.id) ?? [...people].sort((a, b) => b.conflicts - a.conflicts || b.orders - a.orders)[0];
  const selected = people.find((p) => p.person.id === personId) ?? fallback;
  const plan = useMemo(() => (selected ? dayPlan(state, selected.person.id, order) : null), [state, selected, order]);

  if (!selected || !plan) return <EmptyState icon={<MapPin className="h-8 w-8" />} message={t("wo.day.empty")} />;

  const tierLabel = (tier: number | null) => (tier === null ? t("wo.day.tier.none") : t("wo.day.tier", { n: tier }));
  const nights = state.settings.downtimeNights;

  return (
    <div data-testid="day-view" data-order={order}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="min-w-0 text-xs font-medium uppercase tracking-wider text-muted-foreground sm:w-72">
          {t("wo.day.for")}
          <Select value={selected.person.id} onValueChange={(v) => onChange({ person: v })}>
            <SelectTrigger className="mt-1 normal-case tracking-normal" data-testid="day-person"><SelectValue /></SelectTrigger>
            <SelectContent>
              {people.map((p) => (
                <SelectItem key={p.person.id} value={p.person.id}>
                  {fullName(p.person)} · {p.orders === 1 ? t("wo.day.count.one") : t("wo.day.count.many", { n: p.orders })}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </label>
        <div className="sm:ml-auto">
          <p className="mb-1 text-xs font-medium uppercase tracking-wider text-muted-foreground">{t("wo.day.order")}</p>
          <SegmentedSwitch
            size="md"
            ariaLabel={t("wo.day.order")}
            value={order}
            onChange={(v) => onChange({ order: v === "priority" ? null : v })}
            options={[
              { value: "priority", label: t("wo.day.order.priority") },
              { value: "biosecurity", label: t("wo.day.order.biosecurity") },
            ]}
          />
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <StatCard label={t("wo.day.stat.stops")} value={plan.stops.length} helper={plan.orders === 1 ? t("wo.day.count.one") : t("wo.day.count.many", { n: plan.orders })} />
        <StatCard label={t("wo.day.stat.emergency")} value={plan.emergencies} delay={60} />
        <StatCard
          label={t("wo.day.stat.conflicts")}
          value={<span className={plan.conflicts ? "text-destructive" : "text-success"} data-testid="day-conflicts">{plan.conflicts}</span>}
          delay={120}
        />
      </div>

      {order === "biosecurity" && (
        <p
          className={cn("mt-3 flex items-start gap-2 rounded-lg border p-3 text-sm", plan.delayedEmergencies.length ? "border-warning/40 bg-warning/10" : "border-success/40 bg-success/10")}
          data-testid="day-tradeoff"
        >
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-success" aria-hidden />
          <span>
            {t("wo.day.bio.clean")}{" "}
            {plan.delayedEmergencies.length
              ? plan.delayedEmergencies.map((d) => t("wo.day.bio.delayed", { number: d.order.number, site: plan.stops[d.stop].site.name, stop: d.stop + 1, was: d.priorityStop + 1 })).join(" ")
              : t("wo.day.bio.noDelay")}
          </span>
        </p>
      )}

      <ol className="mt-4 space-y-3">
        {plan.stops.map((stop, i) => (
          <li key={stop.site.id} data-testid="day-stop" data-site={stop.site.name} data-conflict={stop.conflictWith ? "1" : "0"}>
            {stop.conflictWith && (
              <p className="mb-2 flex items-start gap-2 rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground" role="note" data-testid="day-flag">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
                <span>
                  <span className="font-medium">{t("wo.day.flag.title")}</span>{" "}
                  {t(nights === 1 ? "wo.day.flag.body.one" : "wo.day.flag.body.many", { from: stop.conflictWith.name, to: stop.site.name, n: nights })}
                </span>
              </p>
            )}
            <Card className={cn("overflow-hidden", stop.conflictWith && "border-destructive/40")}>
              <header className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/40 px-3 py-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-brand text-xs font-medium tabular-nums text-brand-foreground">{i + 1}</span>
                <span className="font-medium text-foreground">{stop.site.name}</span>
                <StatusBadge tone="muted" label={tierLabel(stop.tier)} />
                <span className="ml-auto text-xs text-muted-foreground">{stop.orders.length === 1 ? t("wo.day.count.one") : t("wo.day.count.many", { n: stop.orders.length })}</span>
              </header>
              <ul className="divide-y divide-border">
                {stop.orders.map((w) => (
                  <li key={w.id}>
                    <button
                      type="button"
                      onClick={() => onChange({ wo: w.id })}
                      data-testid="day-order"
                      data-number={w.number}
                      className="flex w-full items-start gap-3 px-3 py-2.5 text-left transition-colors hover:bg-muted/40 focus-visible:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand/40 motion-reduce:transition-none"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-foreground">{w.issue}</span>
                        <span className="block text-xs text-muted-foreground">
                          <span className="tabular-nums">{w.number}</span> · {w.area} · {w.asset}
                        </span>
                      </span>
                      <span className="flex shrink-0 flex-col items-end gap-1">
                        <WorkOrderBadges wo={w} state={state} />
                        <span className={cn("text-xs tabular-nums", daysPastDue(w) ? "font-medium text-destructive" : "text-muted-foreground")}>
                          {daysPastDue(w) ? (daysPastDue(w) === 1 ? t("wo.day.pastDue.one") : t("wo.day.pastDue", { n: daysPastDue(w) })) : t("wo.day.due", { date: formatDate(w.deadlineDate, lang) })}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        ))}
      </ol>
      {plan.stops.length === 0 && <EmptyState icon={<MapPin className="h-8 w-8" />} message={t("wo.day.none", { who: fullName(selected.person) })} className="mt-4" />}

      {/* The rule, labelled as what it is */}
      <Card className="mt-4 border-dashed p-4" data-testid="day-rule">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-foreground">
          <HelpCircle className="h-4 w-4 text-brand" aria-hidden />
          {t("wo.day.rule.title")}
          <StatusBadge tone="warning" label={t("wo.placeholder")} />
        </p>
        <p className="mt-1 max-w-3xl text-sm text-muted-foreground">{t(nights === 1 ? "wo.day.rule.body.one" : "wo.day.rule.body.many", { n: nights })}</p>
        <ul className="mt-2 flex flex-wrap gap-1.5 text-xs">
          <li><StatusBadge tone="muted" label={`${t("wo.day.tier", { n: 1 })}: Sow Farm, Gilt Developer`} /></li>
          <li><StatusBadge tone="muted" label={`${t("wo.day.tier", { n: 2 })}: Nursery`} /></li>
          <li><StatusBadge tone="muted" label={`${t("wo.day.tier", { n: 3 })}: Finisher`} /></li>
          <li><StatusBadge tone="muted" label={`${t("wo.day.tier.none")}: Feed Mill, Truck Wash, Shop, Office`} /></li>
        </ul>
        <p className="mt-2 max-w-3xl text-sm text-foreground" data-testid="day-question">{t("wo.day.rule.question")}</p>
      </Card>
    </div>
  );
};
