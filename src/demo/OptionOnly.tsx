import type { ReactNode } from "react";
import { OptionLabel } from "@/components/ProtoLabel";
import { cn } from "@/lib/utils";
import { useOptions } from "./useOptions";

/**
 * Wraps a control or a section that is outside the base quote: nothing renders
 * with the scope setting off; with it on, the children render with the short
 * "Option" pill beside them. `block` stacks the pill above a section instead of
 * beside a control; `bare` renders the children alone (when the pill sits
 * elsewhere, for example in the section's own heading).
 */
export const OptionOnly = ({
  children,
  block = false,
  bare = false,
  className,
}: {
  children: ReactNode;
  block?: boolean;
  bare?: boolean;
  className?: string;
}) => {
  const options = useOptions();
  if (!options) return null;
  if (bare) return <>{children}</>;
  if (block) {
    return (
      <div className={cn("space-y-2", className)} data-option>
        <OptionLabel />
        {children}
      </div>
    );
  }
  return (
    <span className={cn("inline-flex flex-wrap items-center gap-2", className)} data-option>
      {children}
      <OptionLabel />
    </span>
  );
};
