import { useMemo, useState } from "react";
import { Inbox } from "lucide-react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { useIssues, type IssueFilters, type IssueListItem } from "../hooks/useIssues";
import { useUpdateIssueStatus } from "../hooks/useUpdateIssueStatus";
import { IssueFilterBar } from "./IssueFilterBar";
import { SeverityPill, STATUS_LABELS } from "./IssueStatusPill";
import { formatDate } from "../lib/format";
import type { IssueStatus } from "../lib/types";

const COLUMNS: IssueStatus[] = ["open", "in_review", "for_approval", "resolved", "wont_fix"];

// Column top-accent, tokenized to match the status tones on the pills (WI-1).
const COLUMN_ACCENT: Record<IssueStatus, string> = {
  open: "border-t-info",
  in_review: "border-t-warning",
  for_approval: "border-t-ai",
  resolved: "border-t-success",
  wont_fix: "border-t-muted-foreground/40",
};

interface IssueBoardProps {
  onSelectIssue: (issue: IssueListItem) => void;
  /** Read-only board: view columns and open issues, but no drag-to-change-status. */
  readOnly?: boolean;
}

export const IssueBoard = ({ onSelectIssue, readOnly = false }: IssueBoardProps) => {
  const [filters, setFilters] = useState<IssueFilters>({ includeClosed: true });
  const issuesQuery = useIssues(filters);
  const updateStatus = useUpdateIssueStatus();

  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [overColumn, setOverColumn] = useState<IssueStatus | null>(null);

  const issues = useMemo(() => issuesQuery.data ?? [], [issuesQuery.data]);

  const byStatus = useMemo(() => {
    const map: Record<IssueStatus, IssueListItem[]> = {
      open: [],
      in_review: [],
      for_approval: [],
      resolved: [],
      wont_fix: [],
    };
    for (const issue of issues) map[issue.status]?.push(issue);
    return map;
  }, [issues]);

  const handleDrop = (status: IssueStatus) => {
    if (readOnly) return;
    const id = draggingId;
    setDraggingId(null);
    setOverColumn(null);
    if (!id) return;
    const issue = issues.find((i) => i.id === id);
    if (!issue || issue.status === status) return;
    updateStatus.mutate({ id, status });
  };

  return (
    <div className="flex flex-col">
      <IssueFilterBar
        onChange={setFilters}
        showStatus={false}
        alwaysIncludeClosed
        persistKey="feedback:board"
      />

      {issuesQuery.isLoading ? (
        <p className="text-sm text-muted-foreground px-1 py-4">Loading...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {COLUMNS.map((status) => {
        const items = byStatus[status];
        const isOver = overColumn === status;
        return (
          <div
            key={status}
            onDragOver={
              readOnly
                ? undefined
                : (e) => {
                    e.preventDefault();
                    if (overColumn !== status) setOverColumn(status);
                  }
            }
            onDragLeave={
              readOnly
                ? undefined
                : (e) => {
                    // Only clear when leaving the column, not when moving over a child.
                    if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                      setOverColumn((c) => (c === status ? null : c));
                    }
                  }
            }
            onDrop={readOnly ? undefined : () => handleDrop(status)}
            className={cn(
              "flex flex-col rounded-xl border border-t-2 bg-muted/30 transition-colors",
              COLUMN_ACCENT[status],
              isOver && draggingId && "bg-accent ring-2 ring-foreground/20"
            )}
          >
            <div className="flex items-center justify-between px-3 py-2.5 border-b border-border">
              <span className="text-sm font-medium">{STATUS_LABELS[status]}</span>
              <span className="text-xs text-muted-foreground tabular-nums">
                {items.length}
              </span>
            </div>
            <div className="flex flex-col gap-2 p-2 min-h-[120px]">
              {items.length === 0 && (
                <div className="flex flex-col items-center gap-1 py-8 text-muted-foreground/60">
                  <Inbox className="h-5 w-5" />
                  <span className="text-xs">Empty</span>
                </div>
              )}
              {items.map((issue) => (
                <IssueCard
                  key={issue.id}
                  issue={issue}
                  draggable={!readOnly}
                  dragging={draggingId === issue.id}
                  onDragStart={() => setDraggingId(issue.id)}
                  onDragEnd={() => {
                    setDraggingId(null);
                    setOverColumn(null);
                  }}
                  onSelect={() => onSelectIssue(issue)}
                />
              ))}
            </div>
          </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

interface IssueCardProps {
  issue: IssueListItem;
  draggable: boolean;
  dragging: boolean;
  onDragStart: () => void;
  onDragEnd: () => void;
  onSelect: () => void;
}

const IssueCard = ({
  issue,
  draggable,
  dragging,
  onDragStart,
  onDragEnd,
  onSelect,
}: IssueCardProps) => (
  <Card
    draggable={draggable}
    onDragStart={draggable ? onDragStart : undefined}
    onDragEnd={draggable ? onDragEnd : undefined}
    onClick={onSelect}
    className={cn(
      "p-3 space-y-2 hover:border-foreground/30 transition-colors",
      draggable ? "cursor-grab active:cursor-grabbing" : "cursor-pointer",
      dragging && "opacity-40"
    )}
  >
    <div className="flex items-start gap-2">
      <span className="text-xs font-mono text-muted-foreground mt-0.5">
        {issue.display_key}
      </span>
      <span className="flex-1 text-sm font-medium leading-tight">{issue.title}</span>
    </div>
    <div className="flex items-center gap-2 flex-wrap">
      <SeverityPill severity={issue.severity} />
      {issue.tags.slice(0, 2).map((tag) => (
        <span
          key={tag.id}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground"
        >
          <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tag.color }} />
          {tag.name}
        </span>
      ))}
      {issue.tags.length > 2 && (
        <span className="text-xs text-muted-foreground">+{issue.tags.length - 2}</span>
      )}
    </div>
    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
      <span>{formatDate(issue.created_at)}</span>
      <span className="truncate max-w-[55%]">
        {issue.assignee?.display_name ?? "Unassigned"}
      </span>
    </div>
  </Card>
);
