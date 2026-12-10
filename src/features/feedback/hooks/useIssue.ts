import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { moduleForRoute } from "../lib/modules";
import type { IssueListItem } from "./useIssues";
import type { Profile, Tag } from "../lib/types";

export interface Comment {
  id: string;
  issue_id: string;
  author_id: string | null;
  body: string;
  is_system: boolean;
  created_at: string;
  updated_at: string;
  author?: Profile | null;
}

export interface IssueDetail extends IssueListItem {
  body: string | null;
  resolved_at: string | null;
  comments: Comment[];
}

export const useIssue = (issueId: string | null | undefined) =>
  useQuery({
    queryKey: ["feedback", "issue", issueId],
    enabled: !!issueId,
    queryFn: async (): Promise<IssueDetail> => {
      const { data: issue, error } = await supabase
        .schema("feedback")
        .from("issues")
        .select("*")
        .eq("id", issueId!)
        .single();
      if (error) throw error;

      const { data: tagRows, error: tagErr } = await supabase
        .schema("feedback")
        .from("issue_tags")
        .select("tag:tag_id(*)")
        .eq("issue_id", issueId!);
      if (tagErr) throw tagErr;

      const { data: comments, error: cErr } = await supabase
        .schema("feedback")
        .from("comments")
        .select("*")
        .eq("issue_id", issueId!)
        .order("created_at", { ascending: true });
      if (cErr) throw cErr;

      const userIds = Array.from(
        new Set(
          [issue.author_id, issue.assignee_id, ...(comments ?? []).map((c) => c.author_id)]
            .filter(Boolean) as string[]
        )
      );
      let profilesById = new Map<string, Profile>();
      if (userIds.length) {
        const { data: profiles, error: pErr } = await supabase
          .schema("feedback")
          .from("profiles")
          .select("*")
          .in("id", userIds);
        if (pErr) throw pErr;
        profilesById = new Map((profiles ?? []).map((p) => [p.id, p as Profile]));
      }

      return {
        ...(issue as IssueDetail),
        // Prefer the reporter's chosen module; fall back to the route-derived one.
        moduleKey:
          (issue.context as { moduleKey?: string } | null)?.moduleKey ??
          moduleForRoute((issue.context as { route?: string } | null)?.route)?.key ??
          null,
        tags: (tagRows ?? [])
          .map((r) => r.tag as unknown as Tag | null)
          .filter(Boolean) as Tag[],
        author: issue.author_id ? profilesById.get(issue.author_id) ?? null : null,
        assignee: issue.assignee_id ? profilesById.get(issue.assignee_id) ?? null : null,
        comments: (comments ?? []).map((c) => ({
          ...(c as Comment),
          author: c.author_id ? profilesById.get(c.author_id) ?? null : null,
        })),
      };
    },
  });
