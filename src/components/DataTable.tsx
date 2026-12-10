import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { SortHeader, type SortDir } from "@/components/SortHeader";
import { clickableRowInteraction } from "@/components/RowLink";

/**
 * One column of a DataTable (WI-3). `cell` renders the value for a row; keep any
 * bespoke markup (links, badges, avatars, multi-line cells) inside it.
 */
export type DataColumn<T, K extends string = string> = {
  /** Stable column id; also the sort key when `sortable`. */
  key: K;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: "left" | "right";
  /** Render a shared SortHeader for this column (requires the `sort` prop). */
  sortable?: boolean;
  /** Hide this column below the given breakpoint (scroll mode). */
  hideBelow?: "sm" | "md" | "lg";
  headerClassName?: string;
  cellClassName?: string;
  /** Label shown before the value in stack (card) mode; defaults to `header`. Pass null to omit. */
  stackLabel?: ReactNode;
};

type SortState<K extends string> = {
  sortKey: K;
  sortDir: SortDir;
  onSort: (key: K) => void;
};

/**
 * Row selection. The page keeps its own selection logic (which ids are visible,
 * which rows are processing, etc.); DataTable only renders a consistent leading
 * checkbox column from these callbacks.
 */
type SelectionConfig<T> = {
  isSelected: (row: T) => boolean;
  onToggleRow: (row: T) => void;
  /** Tri-state header checkbox value. */
  headerChecked: boolean | "indeterminate";
  onToggleAll: () => void;
  /** Disable the header checkbox (e.g. when nothing is selectable). */
  headerDisabled?: boolean;
  /** Rows that cannot be selected (e.g. mid-processing) get a disabled checkbox. */
  isRowSelectable?: (row: T) => boolean;
  rowAriaLabel?: (row: T) => string;
};

const HIDE_BELOW = {
  sm: "hidden sm:table-cell",
  md: "hidden md:table-cell",
  lg: "hidden lg:table-cell",
} as const;

/**
 * The one data table (WI-3): standardizes the Card + horizontal-scroll shell, the
 * muted header row, the row hover/keyboard affordances, and the empty state, so
 * the ~12 hand-rolled tables stop each re-deriving them. Columns are a config;
 * cells keep their own markup.
 *
 * Responsive strategy is a prop decided once per table:
 *   - `scroll` (default, retailer/tablet+): the table scrolls horizontally.
 *   - `stack` (buyer/narrow): rows become label:value cards below `md`.
 */
export function DataTable<T, K extends string = string>({
  columns,
  rows,
  getRowKey,
  onRowClick,
  rowClickKeyboard = true,
  selection,
  sort,
  mobile = "scroll",
  minWidth = "min-w-[720px]",
  empty = "Nothing to show.",
  ariaLabel,
  rowClassName,
  rowWrapper,
  footer,
  className,
}: {
  columns: DataColumn<T, K>[];
  rows: T[];
  getRowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  selection?: SelectionConfig<T>;
  /**
   * When the row is the control (default), it becomes a keyboard-focusable
   * role=button. Set false when a cell already carries a focusable link that is
   * the keyboard/middle-click path — then the row click is mouse convenience
   * only and the row highlights on `focus-within`.
   */
  rowClickKeyboard?: boolean;
  sort?: SortState<K>;
  mobile?: "scroll" | "stack";
  minWidth?: string;
  empty?: ReactNode;
  ariaLabel?: string;
  rowClassName?: (row: T) => string | undefined;
  /**
   * Wrap each rendered row (e.g. a per-row Tooltip/ContextMenu). Receives the
   * row and the `<tr>` node; return the wrapped node. The list key is applied by
   * DataTable, so the wrapper need not set one.
   */
  rowWrapper?: (row: T, rowNode: ReactNode) => ReactNode;
  /** Action bar rendered inside the Card, below the table (e.g. an "Add row" button). */
  footer?: ReactNode;
  className?: string;
}) {
  const interactive = !!onRowClick;
  const rowInteractionProps = (row: T) =>
    interactive
      ? rowClickKeyboard
        ? {
            role: "button" as const,
            tabIndex: 0,
            onClick: () => onRowClick!(row),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                onRowClick!(row);
              }
            },
          }
        : { onClick: () => onRowClick!(row) }
      : {};
  // Table rows reuse the shared clickable-row tokens (see components/RowLink) so
  // a table row and a dashboard list row read identically; the inset ring is the
  // table-appropriate variant.
  const interactiveCls =
    interactive &&
    cn(
      "group cursor-pointer",
      clickableRowInteraction,
      rowClickKeyboard
        ? "focus-visible:bg-muted/50 focus-visible:ring-inset"
        : "focus-within:bg-muted/50"
    );

  return (
    <Card className={cn("overflow-hidden", className)}>
      {/* Scroll (and desktop for stack tables): the real table. */}
      <div className={cn("overflow-x-auto", mobile === "stack" && "hidden md:block")}>
        <table className={cn("w-full text-sm", minWidth)} aria-label={ariaLabel}>
          <thead className="border-b border-border bg-muted/50">
            <tr className="text-left">
              {selection && (
                <th className="w-10 px-4 py-3">
                  <Checkbox
                    checked={selection.headerChecked}
                    onCheckedChange={() => selection.onToggleAll()}
                    aria-label="Select all rows"
                    disabled={selection.headerDisabled}
                  />
                </th>
              )}
              {columns.map((col) =>
                col.sortable && sort ? (
                  <SortHeader
                    key={col.key}
                    label={col.header}
                    columnKey={col.key}
                    sortKey={sort.sortKey}
                    sortDir={sort.sortDir}
                    onSort={sort.onSort}
                    align={col.align}
                    className={cn(col.hideBelow && HIDE_BELOW[col.hideBelow], col.headerClassName)}
                  />
                ) : (
                  <th
                    key={col.key}
                    className={cn(
                      "px-4 py-3 font-medium text-muted-foreground",
                      col.align === "right" && "text-right",
                      col.hideBelow && HIDE_BELOW[col.hideBelow],
                      col.headerClassName
                    )}
                  >
                    {col.header}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={columns.length + (selection ? 1 : 0)}
                  className="px-4 py-12 text-center text-muted-foreground"
                >
                  {empty}
                </td>
              </tr>
            ) : (
              rows.map((row) => {
                const trNode = (
                <tr
                  {...rowInteractionProps(row)}
                  className={cn(
                    "transition-colors hover:bg-muted/30 motion-reduce:transition-none",
                    interactiveCls,
                    rowClassName?.(row)
                  )}
                >
                  {selection && (
                    <td
                      className="w-10 px-4 py-3 align-top"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <Checkbox
                        checked={selection.isSelected(row)}
                        onCheckedChange={() => selection.onToggleRow(row)}
                        disabled={
                          selection.isRowSelectable ? !selection.isRowSelectable(row) : false
                        }
                        aria-label={selection.rowAriaLabel?.(row)}
                      />
                    </td>
                  )}
                  {columns.map((col) => (
                    <td
                      key={col.key}
                      className={cn(
                        "px-4 py-3 align-middle",
                        col.align === "right" && "text-right",
                        col.hideBelow && HIDE_BELOW[col.hideBelow],
                        col.cellClassName
                      )}
                    >
                      {col.cell(row)}
                    </td>
                  ))}
                </tr>
                );
                return (
                  <Fragment key={getRowKey(row)}>
                    {rowWrapper ? rowWrapper(row, trNode) : trNode}
                  </Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Stack: rows become label:value cards below md. */}
      {mobile === "stack" && (
        <div className="divide-y divide-border md:hidden">
          {rows.length === 0 ? (
            <div className="px-4 py-12 text-center text-muted-foreground">{empty}</div>
          ) : (
            rows.map((row) => (
              <div
                key={getRowKey(row)}
                {...rowInteractionProps(row)}
                className={cn(
                  "space-y-1.5 px-4 py-3 transition-colors hover:bg-muted/30 motion-reduce:transition-none",
                  interactiveCls,
                  rowClassName?.(row)
                )}
              >
                {selection && (
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={selection.isSelected(row)}
                      onCheckedChange={() => selection.onToggleRow(row)}
                      disabled={
                        selection.isRowSelectable ? !selection.isRowSelectable(row) : false
                      }
                      aria-label={selection.rowAriaLabel?.(row)}
                    />
                  </div>
                )}
                {columns.map((col) => (
                  <div key={col.key} className="flex items-baseline justify-between gap-3">
                    {col.stackLabel !== null && (
                      <span className="text-xs text-muted-foreground">
                        {col.stackLabel ?? col.header}
                      </span>
                    )}
                    <span className="min-w-0 text-right">{col.cell(row)}</span>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      )}

      {footer && <div className="border-t border-border p-3">{footer}</div>}
    </Card>
  );
}
