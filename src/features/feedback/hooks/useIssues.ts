import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { useFeedbackProject } from "./useFeedbackProject";
import { moduleForRoute } from "../lib/modules";
import type {
  IssueSeverity,
  IssueStatus,
  Profile,
  Tag,
} from "../lib/types";

export interface IssueListItem {
  id: string;
  project_id: string;
  display_key: string;
  title: string;
  status: IssueStatus;
  severity: IssueSeverity;
  author_id: string | null;
  assignee_id: string | null;
  created_at: string;
  updated_at: string;
  context: Record<string, unknown>;
  author?: Profile | null;
  assignee?: Profile | null;
  tags: Tag[];
  // Derived from context.route via the module map; null when the route maps to
  // no product module (login, portal index, etc.).
  moduleKey: string | null;
}

export interface IssueFilters {
  search?: string;
  status?: IssueStatus[];
  severity?: IssueSeverity[];
  tagIds?: string[];
  routes?: string[];
  moduleKeys?: string[];
  assigneeId?: string | null;
  authorId?: string | null;
  includeClosed?: boolean;
}

export const useIssues = (filters: IssueFilters = {}) => {
  const { data: project } = useFeedbackProject();

  return useQuery({
    queryKey: ["feedback", "issues", project?.id, filters],
    enabled: !!project,
    queryFn: async (): Promise<IssueListItem[]> => {
      let q = supabase
        .schema("feedback")
        .from("issues")
        .select("*")
        .eq("project_id", project!.id)
        .order("created_at", { ascending: false });

      if (filters.search) {
        q = q.ilike("title", `%${filters.search}%`);
      }
      if (filters.status?.length) {
        q = q.in("status", filters.status);
      } else if (!filters.includeClosed) {
        q = q.in("status", ["open", "in_review", "for_approval"]);
      }
      if (filters.severity?.length) {
        q = q.in("severity", filters.severity);
      }
      if (filters.assigneeId) {
        q = q.eq("assignee_id", filters.assigneeId);
      }
      if (filters.authorId) {
        q = q.eq("author_id", filters.authorId);
      }

      const { data: issues, error } = await q;
      if (error) throw error;

      const issueIds = (issues ?? []).map((i) => i.id);
      const userIds = Array.from(
        new Set(
          (issues ?? []).flatMap((i) => [i.author_id, i.assignee_id]).filter(Boolean) as string[]
        )
      );

      const issueTagsByIssue = new Map<string, Tag[]>();
      let profilesById = new Map<string, Profile>();

      if (issueIds.length) {
        const { data: rows, error: ttErr } = await supabase
          .schema("feedback")
          .from("issue_tags")
          .select("issue_id, tag:tag_id(*)")
          .in("issue_id", issueIds);
        if (ttErr) throw ttErr;
        for (const row of rows ?? []) {
          const arr = issueTagsByIssue.get(row.issue_id) ?? [];
          if (row.tag) arr.push(row.tag as unknown as Tag);
          issueTagsByIssue.set(row.issue_id, arr);
        }
      }

      if (userIds.length) {
        const { data: profiles, error: pErr } = await supabase
          .schema("feedback")
          .from("profiles")
          .select("*")
          .in("id", userIds);
        if (pErr) throw pErr;
        profilesById = new Map((profiles ?? []).map((p) => [p.id, p as Profile]));
      }

      // Tag-filter the result client-side (DB-side requires a more involved join).
      let result = (issues ?? []).map((i) => ({
        ...(i as IssueListItem),
        tags: issueTagsByIssue.get(i.id) ?? [],
        author: i.author_id ? profilesById.get(i.author_id) ?? null : null,
        assignee: i.assignee_id ? profilesById.get(i.assignee_id) ?? null : null,
        // Prefer the module the reporter explicitly chose; fall back to the
        // one derived from the route.
        moduleKey:
          (i.context as { moduleKey?: string } | null)?.moduleKey ??
          moduleForRoute((i.context as { route?: string } | null)?.route)?.key ??
          null,
      }));

      if (filters.tagIds?.length) {
        const set = new Set(filters.tagIds);
        result = result.filter((i) => i.tags.some((t) => set.has(t.id)));
      }

      if (filters.routes?.length) {
        const set = new Set(filters.routes);
        result = result.filter((i) => {
          const route = (i.context as { route?: string } | null)?.route;
          return route ? set.has(route) : false;
        });
      }

      if (filters.moduleKeys?.length) {
        const set = new Set(filters.moduleKeys);
        result = result.filter((i) => (i.moduleKey ? set.has(i.moduleKey) : false));
      }

      return result;
    },
  });
};
