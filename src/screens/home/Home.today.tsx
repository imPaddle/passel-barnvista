import { Fragment, useState } from "react";
import { Link } from "react-router-dom";
import { BarChart3, CalendarDays, ClipboardList, PenSquare } from "lucide-react";
import { siteById, siteDashboardRows, useDomain, useSession } from "@/domain";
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
 * dashboard's other panels (audit work orders, work order totals, audits) need
 * live screenshots before they can be rebuilt faithfully and are left out.
 */
export const HomeToday = () => {
  const state = useDomain();
  const { todaySiteId } = useSession();
  const to = useScreenTo();
  const [hideAreas, setHideAreas] = useState(false);

  const site = siteById(state, todaySiteId) ?? state.sites[0];
  const rows = siteDashboardRows(state, site.id);
  const assetTypes = [...new Set(site.readings.map((r) => r.assetType))];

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
      </div>
    </div>
  );
};
