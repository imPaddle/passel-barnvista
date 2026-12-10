import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * The one search box (WI-3): a leading (non-interactive) search icon over a
 * `type="search"` input, anchored on the a11y-correct Origination Queue search.
 * `onChange` hands back the string value directly (the common call site is
 * `onChange={setQuery}`). Control width with `containerClassName` (e.g.
 * "w-full sm:w-80"); `className` reaches the input itself.
 */
export const SearchInput = ({
  value,
  onChange,
  placeholder,
  ariaLabel,
  className,
  containerClassName,
  autoFocus,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  containerClassName?: string;
  autoFocus?: boolean;
}) => (
  <div className={cn("relative", containerClassName)}>
    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
    <Input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      aria-label={ariaLabel ?? placeholder}
      className={cn("pl-9", className)}
      autoFocus={autoFocus}
    />
  </div>
);
