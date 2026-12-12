import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, CalendarDays, CheckSquare, ClipboardList, DollarSign, PenSquare } from "lucide-react";
import { fullName, personById, siteAuditRows, siteById, siteDashboardRows, useDomain, useSession, workOrderTotalsByType } from "@/domain";
import { useScreenTo } from "@/demo/screenTo";
import { formatDateToday } from "@/i18n";
import { cn } from "@/lib/utils";
import { TodayCard, todayLink, todayTable, todayTd, todayTh } from "@/today/TodayUi";

const outside = (item: string) => `/not-in-prototype?item=${encodeURIComponent(item)}`;

/**
 * Home, Today: the Site Dashboard, as the current application lands on it.
 * A Work Orders table by Location/Area for the "Current Site", and Current Site
 * Readings by asset type. Nothing about training, as today: an employee who
 * only needs a training still lands here.
 *
 * Column names, order and the colored columns follow the current screen. The
 * three panels beside the readings (Work Orders from Audits Not in Compliance,
 * Work Order $ Totals, Audits) were added in Chat E with the columns seen on
 * the recording of the live application (2026-12-11). Their rows are invented:
 * the dollar amounts and the audit names are illustrative, and say so.
 */
export const HomeToday = () => {
  const state = useDomain();
  const { todaySiteId } = useSession();
  const to = useScreenTo();
  const [hideAreas, setHideAreas] = useState(false);

  const site = siteById(state, todaySiteId) ?? state.sites[0];
  const rows = siteDashboardRows(state, site.id);
  const assetTypes = [...new Set(site.readings.map((r) => r.assetType))];
  const nicOrders = state.workOrders.filter((w) => w.siteId === site.id && w.fromAudit).sort((a, b) => b.number.localeCompare(a.number));
  const totals = workOrderTotalsByType(state, site.id);
  const audits = siteAuditRows(state, site.id);
  const dollars = (n: number) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(n);

  const tint = {
    emergency: "bg-destructive/10",
    pastDue: "bg-warning/25",
    audit: "bg-link/10",
    due: "bg-success/10",
  };

  const numberCells = (r: (typeof rows)[number] | (typeof rows)[number]["areas"][number]) => (
    <>
      <td className={todayTd}>{r.pending}</td>
      <td className={todayTd}>{r.open}</td>
      <td className={todayTd}>{r.completed}</td>
      <td className={todayTd}>{r.total}</td>
      <td className={cn(todayTd, tint.emergency)}>{r.emergency}</td>
      <td className={cn(todayTd, tint.pastDue)}>{r.pastDue}</td>
      <td className={cn(todayTd, tint.audit)}>{r.auditWo}</td>
      <td className={cn(todayTd, tint.due)}>{r.auditsDueToday}</td>
      <td className={cn(todayTd, tint.pastDue)}>{r.auditsPastDue}</td>
    </>
  );

  return (
    <div className="min-w-[900px] space-y-4">
      <TodayCard title={<>Work Orders <span className="font-normal">{site.name}</span></>} icon={<ClipboardList className="h-5 w-5" aria-hidden />}>
        <div className="mb-3">
          <button type="button" onClick={() => setHideAreas((v) => !v)} className={todayLink}>
            {hideAreas ? "Show Areas" : "Hide Areas"}
          </button>
        </div>
        <table className={todayTable}>
          <thead>
            <tr>
              <th className={todayTh}>Location/Area</th>
              <th className={todayTh}>Pending</th>
              <th className={todayTh}>Open</th>
              <th className={todayTh}>Completed</th>
              <th className={todayTh}>Total</th>
              <th className={cn(todayTh, "bg-destructive text-white")}>Emergency</th>
              <th className={cn(todayTh, "bg-warning")}>Past Due</th>
              <th className={cn(todayTh, "bg-link text-white")}>Audit WO</th>
              <th className={cn(todayTh, "bg-success text-white")}>Audits Due Today</th>
              <th className={cn(todayTh, "bg-warning")}>Past Due Audits</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <Fragment key={row.name}>
                <tr className="hover:bg-muted">
                  <td className={cn(todayTd, "whitespace-nowrap")}>
                    <Link to={to("/work-orders")} className={todayLink}>{row.name}</Link>
                  </td>
                  {numberCells(row)}
                </tr>
                {!hideAreas &&
                  row.areas.map((area) => (
                    <tr key={`${row.name}-${area.name}`} className="hover:bg-muted">
                      <td className={cn(todayTd, "whitespace-nowrap pl-8")}>{area.name}</td>
                      {numberCells(area)}
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
      </TodayCard>

      <div className="grid grid-cols-12 gap-4">
        <TodayCard className="col-span-5" title="Current Site Readings" icon={<BarChart3 className="h-5 w-5" aria-hidden />}>
          <div className="mb-4">
            <Link to={to(outside("Enter Multiple Readings"))} className={todayLink}>Enter Multiple Readings</Link>
          </div>
          {assetTypes.length === 0 && <p className="text-sm text-muted-foreground">There are no readings for this site.</p>}
          <table className="w-full border-collapse text-sm">
            {assetTypes.map((type) => (
              <tbody key={type}>
                <tr>
                  <th colSpan={4} className={todayTh}>{type}:</th>
                </tr>
                {site.readings
                  .filter((r) => r.assetType === type)
                  .map((r) => (
                    <tr key={r.asset} className="hover:bg-muted">
                      <td className={todayTd}>
                        <Link to={to(outside("Edit This Asset"))} title="Edit This Asset" className={todayLink}>{r.asset}</Link>
                      </td>
                      <td className={cn(todayTd, "whitespace-nowrap")}>
                        <Link to={to(outside("Asset Reading"))} aria-label="Enter a reading" className={cn(todayLink, "mr-2 inline-block")}>
                          <PenSquare className="h-4 w-4" aria-hidden />
                        </Link>
                        <Link to={to(outside("Asset Reading History"))} aria-label="Reading history" className={cn(todayLink, "inline-block")}>
                          <CalendarDays className="h-4 w-4" aria-hidden />
                        </Link>
                      </td>
                      <td className={todayTd}>
                        {r.reading}
                        <br />
                        {formatDateToday(r.readAt)}
                      </td>
                      <td className={todayTd}>
                        <Link to={to(outside("Favorites"))} className={todayLink}>Favorite</Link>
                      </td>
                    </tr>
                  ))}
              </tbody>
            ))}
          </table>
        </TodayCard>

        <div className="col-span-7 space-y-4">
          <TodayCard title="Work Orders from Audits Not in Compliance (NIC)" icon={<ClipboardList className="h-5 w-5" aria-hidden />}>
            <table className="w-full border-collapse text-sm" data-testid="today-nic">
              <thead>
                <tr>
                  <th className={todayTh}>View Work Order</th>
                  <th className={todayTh}>Issue</th>
                  <th className={todayTh}>Status</th>
                  <th className={todayTh}>Est. Completion Date</th>
                  <th className={todayTh}>Deadline Date</th>
                  <th className={todayTh}>Audit</th>
                </tr>
              </thead>
              <tbody>
                {nicOrders.length === 0 && <tr><td colSpan={6} className={todayTd}>There were no WOs found.</td></tr>}
                {nicOrders.map((w) => (
                  <tr key={w.id} className="hover:bg-muted">
                    <td className={todayTd}><Link to={to("/work-orders")} className={todayLink}>{w.number}</Link></td>
                    <td className={todayTd}>{w.issue}</td>
                    <td className={todayTd}>{w.status}</td>
                    <td className={todayTd}>{w.estimatedCompletionDate ? formatDateToday(w.estimatedCompletionDate) : ""}</td>
                    <td className={todayTd}>{formatDateToday(w.deadlineDate)}</td>
                    <td className={todayTd}><Link to={to(outside("Audits"))} className={todayLink}>View Audit</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3"><Link to={to("/work-orders")} className={todayLink}>View All Work Orders</Link></div>
          </TodayCard>

          <TodayCard title="Work Order $ Totals" icon={<DollarSign className="h-5 w-5" aria-hidden />}>
            <table className="w-full border-collapse text-sm" data-testid="today-totals">
              <thead>
                <tr>
                  <th className={todayTh}>WO Type</th>
                  <th className={todayTh}># of WOs</th>
                  <th className={todayTh}>Invoiced Amount</th>
                </tr>
              </thead>
              <tbody>
                {totals.length === 0 && <tr><td colSpan={3} className={todayTd}>There were no WOs found.</td></tr>}
                {totals.map((row) => (
                  <tr key={row.woType} className="hover:bg-muted">
                    <td className={todayTd}>{row.woType}</td>
                    <td className={todayTd}>{row.count}</td>
                    <td className={todayTd}>{dollars(row.invoiced)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-muted-foreground">Amounts are illustrative: invented for the prototype.</p>
          </TodayCard>

          <TodayCard title="Audits" icon={<CheckSquare className="h-5 w-5" aria-hidden />}>
            <table className="w-full border-collapse text-sm" data-testid="today-audits">
              <thead>
                <tr>
                  <th className={todayTh}>Deadline</th>
                  <th className={todayTh}>Description</th>
                  <th className={todayTh}>Responsible</th>
                  <th className={todayTh}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {audits.length === 0 && <tr><td colSpan={4} className={todayTd}>There are no audits due for this site.</td></tr>}
                {audits.map((a) => (
                  <tr key={a.key} className="hover:bg-muted">
                    <td className={cn(todayTd, a.pastDue && tint.pastDue)}>{formatDateToday(a.deadline)}</td>
                    <td className={todayTd}>{a.description}</td>
                    <td className={todayTd}>{personById(state, a.responsibleId) ? fullName(personById(state, a.responsibleId)!) : ""}</td>
                    <td className={todayTd}><Link to={to(outside("Audits"))} className={todayLink}>Take Audit</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="mt-3"><Link to={to(outside("Audits"))} className={todayLink}>View All Audits</Link></div>
            <p className="mt-2 text-xs text-muted-foreground">Audit names are invented; the audit screens are outside the prototype.</p>
          </TodayCard>
        </div>
      </div>
    </div>
  );
};
