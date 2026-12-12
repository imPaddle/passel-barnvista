import { ChevronDown } from "lucide-react";
import { MultiSelectList, type MultiSelectOption } from "@/components/MultiSelectList";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

/**
 * A filter as a pill that opens a checklist: the pill fills when anything is
 * picked and shows how many. Controlled via `selected` + `onChange`. All text
 * comes from the caller (already translated), so it works in either language.
 */
export const FilterMenu = ({
  label,
  options,
  selected,
  onChange,
  labels,
  testId,
}: {
  label: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (values: string[]) => void;
  labels: { search: string; selected: (n: number, total: number) => string; selectAll: string; clearAll: string; empty: string };
  testId?: string;
}) => (
  <Popover>
    <PopoverTrigger asChild>
      <button
        type="button"
        data-testid={testId}
        className={cn(
          "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors motion-reduce:transition-none",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
          selected.length ? "border-brand bg-brand text-brand-foreground" : "border-border bg-card text-foreground hover:border-muted-foreground",
        )}
      >
        {label}
        {selected.length > 0 && <span className="rounded-full bg-brand-foreground/20 px-1.5 text-[10px] tabular-nums">{selected.length}</span>}
        <ChevronDown className="h-3.5 w-3.5" aria-hidden />
      </button>
    </PopoverTrigger>
    <PopoverContent align="start" className="w-[min(20rem,calc(100vw-2rem))] p-3">
      <p className="mb-2 text-sm font-medium text-foreground">{label}</p>
      <MultiSelectList
        options={options}
        selected={selected}
        onChange={onChange}
        searchable={options.length > 8}
        searchPlaceholder={labels.search}
        countLabel={labels.selected}
        selectAllLabel={labels.selectAll}
        clearAllLabel={labels.clearAll}
        emptyLabel={labels.empty}
        maxHeightClass="max-h-64"
      />
    </PopoverContent>
  </Popover>
);
