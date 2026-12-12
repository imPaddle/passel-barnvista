import { useMemo, useState, type ReactNode } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { SearchInput } from "@/components/SearchInput";
import { cn } from "@/lib/utils";

export interface MultiSelectOption {
  id: string;
  label: string;
  /** Optional muted subline under the label (e.g. "4 retailers · 12 stores"). */
  description?: ReactNode;
  /** Optional leading icon (e.g. a Store glyph). */
  icon?: ReactNode;
  /** Optional trailing content, pinned to the row's right edge (e.g. a badge). */
  trailing?: ReactNode;
}

/**
 * A bordered, scrollable checkbox list for picking several options at once — the
 * shared anchor for "assign to multiple X" (retailers, brands, …). Controlled via
 * `selected` (an array of ids) + `onChange`. Optional search and a select-all /
 * clear-all header appear once `searchable` is set or the list is long enough to
 * warrant it. Rows are real `<label>`s wrapping a Checkbox, so they're
 * keyboard-reachable; the hover tint honors `motion-reduce`.
 */
export const MultiSelectList = ({
  options,
  selected,
  onChange,
  searchable = false,
  searchPlaceholder = "Search…",
  itemNoun = "item",
  emptyLabel = "Nothing to choose from.",
  maxHeightClass = "max-h-44",
  showSelectAll = true,
  countLabel,
  selectAllLabel = "Select all",
  clearAllLabel = "Clear all",
  className,
}: {
  options: MultiSelectOption[];
  selected: string[];
  onChange: (next: string[]) => void;
  searchable?: boolean;
  searchPlaceholder?: string;
  /** Singular noun for the count line ("3 of 8 retailers"). */
  itemNoun?: string;
  emptyLabel?: string;
  maxHeightClass?: string;
  /** Show the select-all / clear-all shortcut (off for small fixed sets). */
  showSelectAll?: boolean;
  /** Replaces the built-in English count line ("3 of 8 retailers selected"), for translated screens. */
  countLabel?: (selected: number, total: number) => string;
  selectAllLabel?: string;
  clearAllLabel?: string;
  className?: string;
}) => {
  const [query, setQuery] = useState("");
  const selectedSet = useMemo(() => new Set(selected), [selected]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((o) => o.label.toLowerCase().includes(q));
  }, [options, query]);

  const allSelected = options.length > 0 && selected.length === options.length;

  const toggle = (id: string) =>
    onChange(selectedSet.has(id) ? selected.filter((x) => x !== id) : [...selected, id]);

  return (
    <div className={cn("rounded-xl border border-border p-3", className)}>
      {searchable && (
        <SearchInput value={query} onChange={setQuery} placeholder={searchPlaceholder} />
      )}
      <div
        className={cn(
          "flex items-center justify-between px-1 text-xs",
          searchable && "mt-2"
        )}
      >
        <span className="text-muted-foreground">
          {countLabel ? (
            countLabel(selected.length, options.length)
          ) : (
            <>
              {selected.length} of {options.length} {itemNoun}
              {options.length === 1 ? "" : "s"} selected
            </>
          )}
        </span>
        {showSelectAll && (
          <button
            type="button"
            onClick={() => onChange(allSelected ? [] : options.map((o) => o.id))}
            className="rounded font-medium text-brand hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
          >
            {allSelected ? clearAllLabel : selectAllLabel}
          </button>
        )}
      </div>
      <ul className={cn("mt-2 space-y-1 overflow-y-auto", maxHeightClass)}>
        {filtered.map((o) => (
          <li key={o.id}>
            <label
              className={cn(
                "flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/50 motion-reduce:transition-none",
                selectedSet.has(o.id) && "bg-brand/5"
              )}
            >
              <Checkbox checked={selectedSet.has(o.id)} onCheckedChange={() => toggle(o.id)} />
              {o.icon && <span className="flex-shrink-0 text-muted-foreground">{o.icon}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium text-foreground">
                  {o.label}
                </span>
                {o.description && (
                  <span className="block truncate text-xs text-muted-foreground">
                    {o.description}
                  </span>
                )}
              </span>
              {o.trailing && <span className="flex-shrink-0">{o.trailing}</span>}
            </label>
          </li>
        ))}
        {filtered.length === 0 && (
          <li className="py-4 text-center text-sm text-muted-foreground">
            {query.trim() ? `No ${itemNoun}s match "${query.trim()}".` : emptyLabel}
          </li>
        )}
      </ul>
    </div>
  );
};
