import { type ReactNode, useState } from "react";
import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type SortDir = "asc" | "desc";

/**
 * The one sortable-column header + sort-state hook (WI-3). Anchored on the
 * Origination Queue's a11y-correct header (it emits `aria-sort` and reveals the
 * sort affordance on hover), so every sortable table shares one icon vocabulary
 * and one keyboard/aria contract.
 */
export function useSort<K extends string>(initialKey: K, initialDir: SortDir = "asc") {
  const [sortKey, setSortKey] = useState<K>(initialKey);
  const [sortDir, setSortDir] = useState<SortDir>(initialDir);
  // Same column toggles direction; a new column starts ascending.
  const toggleSort = (key: K) => {
    if (key === sortKey) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };
  return { sortKey, sortDir, toggleSort, setSortKey, setSortDir };
}

export function SortHeader<K extends string>({
  label,
  columnKey,
  sortKey,
  sortDir,
  onSort,
  align = "left",
  className,
}: {
  label: ReactNode;
  /** This column's key. */
  columnKey: K;
  /** The currently active sort key. */
  sortKey: K;
  sortDir: SortDir;
  onSort: (key: K) => void;
  align?: "left" | "right";
  className?: string;
}) {
  const active = sortKey === columnKey;
  return (
    <th
      className={cn("px-4 py-3 font-medium text-muted-foreground", align === "right" && "text-right", className)}
      aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(columnKey)}
        className={cn(
          "group inline-flex items-center gap-1.5 rounded transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 motion-reduce:transition-none",
          align === "right" && "flex-row-reverse",
          active && "text-foreground"
        )}
      >
        {label}
        {active ? (
          sortDir === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-60 motion-reduce:transition-none" />
        )}
      </button>
    </th>
  );
}
