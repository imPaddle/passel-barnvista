import { useState } from "react";
import { format, parse, isValid } from "date-fns";
import { Calendar as CalendarIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

interface DatePickerProps {
  /** ISO date string, "yyyy-MM-dd" (empty for no selection). */
  value: string;
  onChange: (value: string) => void;
  fromYear?: number;
  toYear?: number;
  placeholder?: string;
  className?: string;
  /** Disable (grey out) every day before this date — e.g. to forbid backdating. */
  disabledBefore?: Date;
}

/**
 * On-brand date picker: a button that opens a Popover with the shadcn Calendar
 * (react-day-picker), month + year dropdowns for fast navigation (essential for
 * dates of birth). Value is an ISO "yyyy-MM-dd" string so it drops in wherever a
 * native <input type="date"> was used.
 */
export const DatePicker = ({
  value,
  onChange,
  fromYear = 1920,
  toYear = new Date().getFullYear(),
  placeholder = "Select a date",
  className,
  disabledBefore,
}: DatePickerProps) => {
  const [open, setOpen] = useState(false);
  const parsed = value ? parse(value, "yyyy-MM-dd", new Date()) : undefined;
  const selected = parsed && isValid(parsed) ? parsed : undefined;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          type="button"
          variant="outline"
          className={cn(
            "w-full justify-start px-3 font-normal transition-colors hover:border-brand/40",
            !selected && "text-muted-foreground",
            className
          )}
        >
          <CalendarIcon className="mr-2 h-4 w-4 text-muted-foreground" />
          {selected ? format(selected, "MMMM d, yyyy") : placeholder}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-auto p-0" align="start">
        <Calendar
          mode="single"
          selected={selected}
          defaultMonth={selected}
          disabled={disabledBefore ? { before: disabledBefore } : undefined}
          onSelect={(d) => {
            if (d) onChange(format(d, "yyyy-MM-dd"));
            setOpen(false);
          }}
          captionLayout="dropdown-buttons"
          fromYear={fromYear}
          toYear={toYear}
          initialFocus
          classNames={{
            // Style the month/year dropdowns; hide RDP's overlaid text label so
            // the styled native selects are the only visible control.
            caption_dropdowns: "flex justify-center gap-1.5",
            caption_label: "hidden",
            dropdown_icon: "hidden",
            dropdown:
              "cursor-pointer appearance-none rounded-md border border-input bg-background px-2 py-1 text-sm font-medium focus:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
            vhidden: "sr-only",
          }}
        />
      </PopoverContent>
    </Popover>
  );
};
