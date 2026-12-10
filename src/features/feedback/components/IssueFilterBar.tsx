import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Filter } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import { MODULES } from "../lib/modules";
import type { IssueFilters } from "../hooks/useIssues";
import type { IssueSeverity, IssueStatus, Tag } from "../lib/types";

const STATUSES: IssueStatus[] = ["open", "in_review", "for_approval", "resolved", "wont_fix"];
const SEVERITIES: IssueSeverity[] = ["high", "medium", "low"];

interface StoredFilters {
  search?: string;
  status?: IssueStatus[];
  severity?: IssueSeverity[];
  tags?: string[];
  routes?: string[];
  modules?: string[];
  includeClosed?: boolean;
}

// Restore filter UI state saved under `key` so filters survive navigating into an
// issue and back (the list remounts). Scoped per view via the key.
const readStored = (key: string | undefined): StoredFilters => {
  if (!key) return {};
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as StoredFilters) : {};
  } catch {
    return {};
  }
};

interface IssueFilterBarProps {
  onChange: (filters: IssueFilters) => void;
  // The board already splits issues into status columns, so it hides the
  // status filter and always loads closed issues.
  showStatus?: boolean;
  alwaysIncludeClosed?: boolean;
  // Optional actions rendered at the end of the toolbar (e.g. export).
  trailing?: React.ReactNode;
  // When set, filter state is persisted to sessionStorage under this key and
  // restored on mount, so it survives navigation. Omit for ephemeral filtering.
  persistKey?: string;
}

export const IssueFilterBar = ({
  onChange,
  showStatus = true,
  alwaysIncludeClosed = false,
  trailing,
  persistKey,
}: IssueFilterBarProps) => {
  const [stored] = useState(() => readStored(persistKey));
  const [search, setSearch] = useState(stored.search ?? "");
  const [statusFilter, setStatusFilter] = useState<IssueStatus[]>(stored.status ?? []);
  const [severityFilter, setSeverityFilter] = useState<IssueSeverity[]>(stored.severity ?? []);
  const [tagFilter, setTagFilter] = useState<string[]>(stored.tags ?? []);
  const [routeFilter, setRouteFilter] = useState<string[]>(stored.routes ?? []);
  const [moduleFilter, setModuleFilter] = useState<string[]>(stored.modules ?? []);
  const [includeClosed, setIncludeClosed] = useState(stored.includeClosed ?? false);

  const { data: project } = useFeedbackProject();
  const tagsQuery = useQuery({
    queryKey: ["feedback", "tags", project?.id],
    enabled: !!project,
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("feedback")
        .from("tags")
        .select("*")
        .eq("project_id", project!.id)
        .order("name");
      if (error) throw error;
      return (data ?? []) as Tag[];
    },
  });

  // Distinct app pages (context.route) across the project's issues.
  const routesQuery = useQuery({
    queryKey: ["feedback", "issueRoutes", project?.id],
    enabled: !!project,
    queryFn: async () => {
      const { data, error } = await supabase
        .schema("feedback")
        .from("issues")
        .select("route:context->>route")
        .eq("project_id", project!.id);
      if (error) throw error;
      const routes = (data ?? [])
        .map((r) => (r as { route: string | null }).route)
        .filter((r): r is string => !!r);
      return Array.from(new Set(routes)).sort();
    },
  });

  const filters: IssueFilters = useMemo(
    () => ({
      search: search.trim() || undefined,
      status: showStatus && statusFilter.length ? statusFilter : undefined,
      severity: severityFilter.length ? severityFilter : undefined,
      tagIds: tagFilter.length ? tagFilter : undefined,
      routes: routeFilter.length ? routeFilter : undefined,
      moduleKeys: moduleFilter.length ? moduleFilter : undefined,
      includeClosed: alwaysIncludeClosed ? true : includeClosed,
    }),
    [search, statusFilter, severityFilter, tagFilter, routeFilter, moduleFilter, includeClosed, showStatus, alwaysIncludeClosed]
  );

  // Persist the raw filter state so it restores after navigating into an issue
  // and back. Keyed per view; no-op when persistKey is omitted.
  useEffect(() => {
    if (!persistKey) return;
    try {
      sessionStorage.setItem(
        persistKey,
        JSON.stringify({
          search,
          status: statusFilter,
          severity: severityFilter,
          tags: tagFilter,
          routes: routeFilter,
          modules: moduleFilter,
          includeClosed,
        })
      );
    } catch {
      // ignore storage quota / serialization errors
    }
  }, [persistKey, search, statusFilter, severityFilter, tagFilter, routeFilter, moduleFilter, includeClosed]);

  // Push changes up without making `onChange` a dependency (parents need not
  // memoize it).
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  useEffect(() => {
    onChangeRef.current(filters);
  }, [filters]);

  const activeFilterCount =
    (showStatus ? statusFilter.length : 0) +
    severityFilter.length +
    tagFilter.length +
    routeFilter.length +
    moduleFilter.length +
    (!alwaysIncludeClosed && includeClosed ? 1 : 0);

  const toggleStatus = (s: IssueStatus) =>
    setStatusFilter((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const toggleSeverity = (s: IssueSeverity) =>
    setSeverityFilter((p) => (p.includes(s) ? p.filter((x) => x !== s) : [...p, s]));
  const toggleTag = (id: string) =>
    setTagFilter((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const toggleRoute = (route: string) =>
    setRouteFilter((p) => (p.includes(route) ? p.filter((x) => x !== route) : [...p, route]));
  const toggleModule = (key: string) =>
    setModuleFilter((p) => (p.includes(key) ? p.filter((x) => x !== key) : [...p, key]));

  const clear = () => {
    setStatusFilter([]);
    setSeverityFilter([]);
    setTagFilter([]);
    setRouteFilter([]);
    setModuleFilter([]);
    setIncludeClosed(false);
  };

  return (
    <div className="flex items-center gap-2 px-1 pb-3">
      <div className="relative flex-1">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search issues"
          className="pl-8 h-9"
        />
      </div>
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-9 gap-1.5">
            <Filter className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <span className="ml-1 h-4 w-4 rounded-full bg-foreground text-background text-[10px] flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72 p-4 space-y-4">
          {showStatus && (
            <FilterGroup label="Status">
              {STATUSES.map((s) => (
                <PillToggle
                  key={s}
                  active={statusFilter.includes(s)}
                  onClick={() => toggleStatus(s)}
                >
                  {s.replace("_", " ")}
                </PillToggle>
              ))}
            </FilterGroup>
          )}
          <FilterGroup label="Severity">
            {SEVERITIES.map((s) => (
              <PillToggle
                key={s}
                active={severityFilter.includes(s)}
                onClick={() => toggleSeverity(s)}
              >
                {s}
              </PillToggle>
            ))}
          </FilterGroup>
          <FilterGroup label="Module">
            {MODULES.map((m) => (
              <PillToggle
                key={m.key}
                active={moduleFilter.includes(m.key)}
                onClick={() => toggleModule(m.key)}
              >
                <span className="normal-case">{m.name}</span>
              </PillToggle>
            ))}
          </FilterGroup>
          {tagsQuery.data && tagsQuery.data.length > 0 && (
            <FilterGroup label="Tags">
              {tagsQuery.data.map((tag) => (
                <PillToggle
                  key={tag.id}
                  active={tagFilter.includes(tag.id)}
                  onClick={() => toggleTag(tag.id)}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: tag.color }}
                  />
                  {tag.name}
                </PillToggle>
              ))}
            </FilterGroup>
          )}
          {routesQuery.data && routesQuery.data.length > 0 && (
            <FilterGroup label="Page">
              {routesQuery.data.map((route) => (
                <PillToggle
                  key={route}
                  active={routeFilter.includes(route)}
                  onClick={() => toggleRoute(route)}
                >
                  <span className="font-mono normal-case max-w-[180px] truncate">{route}</span>
                </PillToggle>
              ))}
            </FilterGroup>
          )}
          <div className="flex items-center justify-between pt-2 border-t border-border">
            {!alwaysIncludeClosed ? (
              <label className="text-xs text-muted-foreground flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={includeClosed}
                  onChange={(e) => setIncludeClosed(e.target.checked)}
                  className="rounded"
                />
                Include closed
              </label>
            ) : (
              <span />
            )}
            {activeFilterCount > 0 && (
              <Button variant="ghost" size="sm" onClick={clear}>
                Clear
              </Button>
            )}
          </div>
        </PopoverContent>
      </Popover>
      {trailing}
    </div>
  );
};

const FilterGroup = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1.5">
    <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
    <div className="flex flex-wrap gap-1.5">{children}</div>
  </div>
);

const PillToggle = ({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={cn(
      "px-2 py-1 rounded-full text-xs flex items-center gap-1.5 border transition-colors capitalize",
      active
        ? "border-foreground bg-foreground text-background"
        : "border-border text-muted-foreground hover:text-foreground"
    )}
  >
    {children}
  </button>
);
