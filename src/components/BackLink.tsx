import type { ReactNode } from "react";
import { Link, type To } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The one "back" affordance (WI-5). Anchored on the LoanDetailView back-link:
 * a muted, arrow-led link that warms to foreground on hover. Pass `to` for a
 * route link, or `onClick` for history-based back navigation (navigate(-1)).
 */
export const BackLink = ({
  to,
  onClick,
  children,
  className,
}: {
  to?: To;
  onClick?: () => void;
  children: ReactNode;
  className?: string;
}) => {
  const classes = cn(
    "mb-4 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground motion-reduce:transition-none",
    className
  );
  const inner = (
    <>
      <ArrowLeft className="h-4 w-4" />
      {children}
    </>
  );
  if (to) {
    return (
      <Link to={to} className={classes}>
        {inner}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={classes}>
      {inner}
    </button>
  );
};
