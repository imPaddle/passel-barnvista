import { StatusBadge } from "@/components/StatusBadge";
import type { StatusTone } from "@/lib/status";
import type { IssueStatus, IssueSeverity } from "../lib/types";

const STATUS_LABELS: Record<IssueStatus, string> = {
  open: "Open",
  in_review: "In review",
  for_approval: "For approval",
  resolved: "Resolved",
  wont_fix: "Won't fix",
};

// Feedback status/severity -> shared tone vocabulary (WI-1). Previously these
// hardcoded raw Tailwind palette (blue/amber/violet/emerald/red) and would not
// follow a theme swap; now they render through the app-wide StatusBadge.
export const ISSUE_STATUS_TONE: Record<IssueStatus, StatusTone> = {
  open: "info",
  in_review: "warning",
  for_approval: "ai",
  resolved: "success",
  wont_fix: "muted",
};

const SEVERITY_TONE: Record<IssueSeverity, StatusTone> = {
  low: "muted",
  medium: "warning",
  high: "destructive",
};

export const StatusPill = ({ status }: { status: IssueStatus }) => (
  <StatusBadge tone={ISSUE_STATUS_TONE[status]} label={STATUS_LABELS[status]} />
);

export const SeverityPill = ({ severity }: { severity: IssueSeverity }) => (
  <StatusBadge tone={SEVERITY_TONE[severity]} label={severity} className="capitalize" />
);

export { STATUS_LABELS };
