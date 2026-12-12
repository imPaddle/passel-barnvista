import { useMemo, useState, type ReactNode } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { SearchInput } from "@/components/SearchInput";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface PersonOption {
  id: string;
  name: string;
  /** A muted second line ("Animal Caretaker · Sow Farm 2"). */
  detail?: ReactNode;
  /** Extra text the search also looks in. */
  keywords?: string;
}

/**
 * Pick one person from a long list: a button showing the current pick that
 * opens a searchable list. For short lists use `Select`. Controlled via
 * `value` + `onChange`; all text comes from the caller, already translated.
 */
export const PersonPicker = ({
  options,
  value,
  onChange,
  placeholder,
  searchPlaceholder,
  emptyLabel,
  ariaLabel,
  className,
  testId,
}: {
  options: PersonOption[];
  value: string | null;
  onChange: (id: string) => void;
  placeholder: string;
  searchPlaceholder: string;
  emptyLabel: string;
  ariaLabel: string;
  className?: string;
  testId?: string;
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const current = options.find((o) => o.id === value);
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (q ? options.filter((o) => `${o.name} ${o.keywords ?? ""}`.toLowerCase().includes(q)) : options).slice(0, 60);
  }, [options, query]);

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
    >
      <PopoverTrigger asChild>
        <button
          type="button"
          aria-label={ariaLabel}
          data-testid={testId}
          className={cn(
            "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-input bg-background px-3 text-left text-sm",
            "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
            className,
          )}
        >
          <span className={cn("min-w-0 truncate", !current && "text-muted-foreground")}>{current ? current.name : placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[min(22rem,calc(100vw-2rem))] p-2">
        <SearchInput value={query} onChange={setQuery} placeholder={searchPlaceholder} ariaLabel={searchPlaceholder} autoFocus />
        <ul className="mt-2 max-h-64 overflow-y-auto" role="listbox" aria-label={ariaLabel}>
          {shown.length === 0 && <li className="px-2 py-6 text-center text-sm text-muted-foreground">{emptyLabel}</li>}
          {shown.map((o) => (
            <li key={o.id} role="option" aria-selected={o.id === value}>
              <button
                type="button"
                data-testid="person-option"
                onClick={() => {
                  onChange(o.id);
                  setOpen(false);
                  setQuery("");
                }}
                className="flex w-full items-start gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted focus-visible:bg-muted focus-visible:outline-none"
              >
                <Check className={cn("mt-0.5 h-4 w-4 shrink-0 text-brand", o.id === value ? "opacity-100" : "opacity-0")} aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-foreground">{o.name}</span>
                  {o.detail && <span className="block truncate text-xs text-muted-foreground">{o.detail}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
};
