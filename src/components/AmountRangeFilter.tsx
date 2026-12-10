import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/**
 * A min/max currency range filter (WI-8): two `$`-prefixed number inputs with an
 * en-dash between them, used to bound a list by amount (pending transactions,
 * ledger events). Values are held as strings by the caller ("" means unbounded);
 * spinners are stripped app-wide by the global number-input rule.
 */
export const AmountRangeFilter = ({
  min,
  max,
  onMin,
  onMax,
  className,
}: {
  min: string;
  max: string;
  onMin: (value: string) => void;
  onMax: (value: string) => void;
  className?: string;
}) => (
  <div className={cn("flex items-center gap-2", className)}>
    <AmountInput placeholder="Min" value={min} onChange={onMin} />
    <span className="text-sm text-muted-foreground">–</span>
    <AmountInput placeholder="Max" value={max} onChange={onMax} />
  </div>
);

const AmountInput = ({
  placeholder,
  value,
  onChange,
}: {
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) => (
  <div className="relative">
    <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">$</span>
    <Input
      className="w-24 pl-5 tabular-nums"
      type="number"
      step="any"
      min="0"
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);
