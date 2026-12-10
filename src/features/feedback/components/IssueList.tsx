import { useState } from "react";
import { Inbox, Download, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useIssues, type IssueFilters, type IssueListItem } from "../hooks/useIssues";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import { StatusPill, SeverityPill } from "./IssueStatusPill";
import { IssueFilterBar } from "./IssueFilterBar";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { buildIssuesExportZip, downloadBlob } from "../lib/exportIssues";
import { MODULE_BY_KEY } from "../lib/modules";
import { formatDate } from "../lib/format";

interface IssueListProps {
  onSelectIssue: (issue: IssueListItem) => void;
  compact?: boolean;
  // When set, filters persist across navigation (e.g. into an issue and back).
  filterPersistKey?: string;
}

export const IssueList = ({ onSelectIssue, compact, filterPersistKey }: IssueListProps) => {
  const [filters, setFilters] = useState<IssueFilters>({});
  const [exporting, setExporting] = useState(false);

  const issuesQuery = useIssues(filters);
  // The export is a complete handoff: every status (including resolved and
  // won't-fix), not just whatever the on-screen filter is showing.
  const exportQuery = useIssues({ includeClosed: true });

  const { data: project } = useFeedbackProject();
  const { data: member } = useCurrentMember();
  const isAdmin = member?.role === "admin";

  const issues = issuesQuery.data ?? [];
  const exportSet = exportQuery.data ?? [];
  const handleExport = async () => {
    if (exporting || exportSet.length === 0) return;
    setExporting(true);
    try {
      const blob = await buildIssuesExportZip(exportSet, project);
      const stamp = new Date().toISOString().slice(0, 10);
      const prefix = project?.slug ?? "issues";
      downloadBlob(blob, `${prefix}-issues-${stamp}.zip`);
    } catch (err) {
      console.error("Issue export failed", err);
      alert("Export failed. Check the console for details.");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex flex-col h-full">
      <IssueFilterBar
        onChange={setFilters}
        persistKey={filterPersistKey}
        trailing={
          isAdmin && (
            <Button
              variant="outline"
              size="sm"
              className="h-9 gap-1.5"
              onClick={handleExport}
              disabled={exportSet.length === 0 || exporting}
              title="Export all issues (every status, including resolved and won't-fix) as a Markdown + screenshots zip"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {exporting ? "Exporting…" : "Export"}
            </Button>
          )
        }
      />

      <div className="flex-1 overflow-y-auto -mx-1">
        {issuesQuery.isLoading && (
          <p className="text-sm text-muted-foreground px-2 py-4">Loading...</p>
        )}
        {issuesQuery.data && issues.length === 0 && (
          <div className="px-2 py-12 text-center text-sm text-muted-foreground space-y-2">
            <Inbox className="h-8 w-8 mx-auto opacity-50" />
            <p>No issues match.</p>
          </div>
        )}
        <ul className="divide-y divide-border">
          {issues.map((issue) => (
            <li key={issue.id}>
              <IssueRow issue={issue} onSelect={onSelectIssue} compact={compact} />
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

interface IssueRowProps {
  issue: IssueListItem;
  onSelect: (issue: IssueListItem) => void;
  compact?: boolean;
}

const IssueRow = ({ issue, onSelect, compact }: IssueRowProps) => (
  <button type="button" onClick={() => onSelect(issue)} className="w-full text-left">
    <div
      className={cn(
        "flex flex-col gap-1.5 px-2 py-3 hover:bg-muted/50 transition-colors cursor-pointer rounded-md",
        compact && "py-2"
      )}
    >
      <div className="flex items-start gap-2">
        <span className="text-xs font-mono text-muted-foreground mt-0.5">
          {issue.display_key}
        </span>
        <span className="flex-1 text-sm font-medium leading-tight">{issue.title}</span>
        <StatusPill status={issue.status} />
      </div>
      <div className="flex items-center gap-2 flex-wrap pl-12">
        <SeverityPill severity={issue.severity} />
        {issue.moduleKey && MODULE_BY_KEY[issue.moduleKey] && (
          <span className="inline-flex items-center rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
            {MODULE_BY_KEY[issue.moduleKey].name}
          </span>
        )}
        {issue.tags.slice(0, 3).map((tag) => (
          <span
            key={tag.id}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground"
          >
            <span
              className="h-1.5 w-1.5 rounded-full"
              style={{ backgroundColor: tag.color }}
            />
            {tag.name}
          </span>
        ))}
        {issue.tags.length > 3 && (
          <span className="text-xs text-muted-foreground">+{issue.tags.length - 3}</span>
        )}
        <span className="text-xs text-muted-foreground ml-auto" title={timeAgo(issue.created_at)}>
          {issue.author?.display_name ?? "Unknown"} · {formatDate(issue.created_at)}
        </span>
      </div>
    </div>
  </button>
);

const timeAgo = (iso: string): string => {
  const ms = Date.now() - new Date(iso).getTime();
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const d = Math.floor(hr / 24);
  if (d < 30) return `${d}d ago`;
  const mo = Math.floor(d / 30);
  if (mo < 12) return `${mo}mo ago`;
  return `${Math.floor(mo / 12)}y ago`;
};
