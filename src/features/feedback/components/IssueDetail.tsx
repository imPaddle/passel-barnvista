import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Pencil,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  ConfirmDialog,
} from "@/components/ConfirmDialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { supabase } from "../lib/client";
import { useIssue } from "../hooks/useIssue";
import { useAuth } from "@/lib/auth";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import { StatusPill, SeverityPill, STATUS_LABELS } from "./IssueStatusPill";
import { PinPreview } from "./PinPreview";
import { formatDate } from "../lib/format";
import { MODULE_BY_KEY, MODULES } from "../lib/modules";
import type { PinData } from "../lib/pin";
import type {
  IssueSeverity,
  IssueStatus,
  Profile,
  Tag,
} from "../lib/types";

interface IssueDetailProps {
  issueId: string;
  onBack?: () => void;
}

const STATUSES: IssueStatus[] = ["open", "in_review", "for_approval", "resolved", "wont_fix"];
const SEVERITIES: IssueSeverity[] = ["low", "medium", "high"];

export const IssueDetail = ({ issueId, onBack }: IssueDetailProps) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: member } = useCurrentMember();
  const { data: project } = useFeedbackProject();
  const canWrite = member?.role === "admin" || member?.role === "member";

  const issueQuery = useIssue(issueId);
  const [contextOpen, setContextOpen] = useState(false);
  const [commentDraft, setCommentDraft] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  // Title/body edit is a commit-on-Save draft (record of account), separate from
  // the inline triage fields below which mutate on change.
  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState("");
  const [bodyDraft, setBodyDraft] = useState("");

  // Mark this issue's notifications read for the current user on view.
  useEffect(() => {
    if (!issueId) return;
    supabase
      .schema("feedback")
      .rpc("mark_issue_notifications_read", { p_issue_id: issueId })
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ["feedback", "unreadCount"] });
      });
  }, [issueId, queryClient]);

  const membersQuery = useQuery({
    queryKey: ["feedback", "members", project?.id],
    enabled: !!project,
    queryFn: async () => {
      const { data: members, error } = await supabase
        .schema("feedback")
        .from("project_members")
        .select("user_id, role")
        .eq("project_id", project!.id);
      if (error) throw error;
      const ids = (members ?? []).map((m) => m.user_id);
      if (!ids.length) return [] as Profile[];
      const { data: profiles, error: pErr } = await supabase
        .schema("feedback")
        .from("profiles")
        .select("*")
        .in("id", ids);
      if (pErr) throw pErr;
      return (profiles ?? []) as Profile[];
    },
  });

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

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["feedback", "issue", issueId] });
    queryClient.invalidateQueries({ queryKey: ["feedback", "issues"] });
  };

  const updateStatus = useMutation({
    mutationFn: async (status: IssueStatus) => {
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .update({ status })
        .eq("id", issueId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  // Title + body edit. Author (or an admin) can revise the content they filed;
  // an empty body is stored as null so the "no body" affordance stays honest.
  const updateContent = useMutation({
    mutationFn: async ({ title, body }: { title: string; body: string }) => {
      const trimmedTitle = title.trim();
      if (!trimmedTitle) throw new Error("Title can't be empty.");
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .update({ title: trimmedTitle, body: body.trim() || null })
        .eq("id", issueId);
      if (error) throw error;
    },
    onSuccess: () => {
      setEditing(false);
      invalidate();
    },
  });

  const updateSeverity = useMutation({
    mutationFn: async (severity: IssueSeverity) => {
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .update({ severity })
        .eq("id", issueId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const updateAssignee = useMutation({
    mutationFn: async (assignee_id: string | null) => {
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .update({ assignee_id })
        .eq("id", issueId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  // Module lives in the context JSON, so merge rather than overwrite. Empty
  // string means explicitly unassigned (no route-derived fallback).
  const updateModule = useMutation({
    mutationFn: async (moduleKey: string) => {
      const baseContext = (issueQuery.data?.context as Record<string, unknown>) ?? {};
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .update({ context: { ...baseContext, moduleKey } })
        .eq("id", issueId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  const toggleTag = useMutation({
    mutationFn: async ({ tagId, on }: { tagId: string; on: boolean }) => {
      if (on) {
        const { error } = await supabase
          .schema("feedback")
          .from("issue_tags")
          .insert({ issue_id: issueId, tag_id: tagId });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .schema("feedback")
          .from("issue_tags")
          .delete()
          .eq("issue_id", issueId)
          .eq("tag_id", tagId);
        if (error) throw error;
      }
    },
    onSuccess: invalidate,
  });

  const deleteIssue = useMutation({
    mutationFn: async () => {
      const pin = (issueQuery.data?.context as any)?.pin as
        | { screenshot_url?: string }
        | undefined;
      if (pin?.screenshot_url) {
        const marker = "/feedback-screenshots/";
        const idx = pin.screenshot_url.indexOf(marker);
        if (idx >= 0) {
          const path = pin.screenshot_url.slice(idx + marker.length);
          // Best-effort; if delete is denied, the row delete still proceeds.
          await supabase.storage.from("feedback-screenshots").remove([path]);
        }
      }
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .delete()
        .eq("id", issueId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "issues"] });
      queryClient.invalidateQueries({ queryKey: ["feedback", "unreadCount"] });
      setDeleteOpen(false);
      onBack?.();
    },
  });

  const addComment = useMutation({
    mutationFn: async () => {
      if (!user) throw new Error("Not signed in");
      const { error } = await supabase
        .schema("feedback")
        .from("comments")
        .insert({
          issue_id: issueId,
          author_id: user.id,
          body: commentDraft.trim(),
        });
      if (error) throw error;
    },
    onSuccess: () => {
      setCommentDraft("");
      queryClient.invalidateQueries({ queryKey: ["feedback", "issue", issueId] });
    },
  });

  if (issueQuery.isLoading) {
    return <p className="text-sm text-muted-foreground p-6">Loading...</p>;
  }
  if (!issueQuery.data) {
    return <p className="text-sm text-muted-foreground p-6">Issue not found.</p>;
  }

  const issue = issueQuery.data;
  const isReadOnly = !canWrite;
  const tagIdsOnIssue = new Set(issue.tags.map((t) => t.id));
  const ctxRoute = (issue.context as any)?.route as string | undefined;
  const ctxPersona = (issue.context as any)?.persona as string | undefined;
  const ctxPin = (issue.context as any)?.pin as PinData | undefined;
  const canDelete =
    !!user && (user.id === issue.author_id || member?.role === "admin");
  // The person who filed an issue can edit its title/body; admins can too.
  const canEditContent =
    !!user && (user.id === issue.author_id || member?.role === "admin");

  const startEdit = () => {
    setTitleDraft(issue.title);
    setBodyDraft(issue.body ?? "");
    setEditing(true);
  };

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          {onBack ? (
            <Button variant="ghost" size="sm" onClick={onBack} className="-ml-2">
              <ArrowLeft className="h-4 w-4 mr-1" /> Back
            </Button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-1">
            {canEditContent && !editing && (
              <Button
                variant="ghost"
                size="sm"
                onClick={startEdit}
                className="text-muted-foreground hover:text-foreground"
              >
                <Pencil className="h-4 w-4 mr-1" /> Edit
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteOpen(true)}
                className="text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-4 w-4 mr-1" /> Delete
              </Button>
            )}
          </div>
        </div>
        <div className="flex items-start gap-3">
          <span className="text-xs font-mono text-muted-foreground mt-1.5">
            {issue.display_key}
          </span>
          {editing ? (
            <Input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              aria-label="Issue title"
              placeholder="Issue title"
              autoFocus
              className="flex-1 h-auto py-1 text-xl font-semibold leading-tight"
            />
          ) : (
            <h1 className="flex-1 text-xl font-semibold leading-tight">{issue.title}</h1>
          )}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <StatusPill status={issue.status} />
          <SeverityPill severity={issue.severity} />
          {issue.tags.map((tag) => (
            <span
              key={tag.id}
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: tag.color }}
              />
              {tag.name}
            </span>
          ))}
          <span className="text-xs text-muted-foreground ml-auto">
            Filed by {issue.author?.display_name ?? "Unknown"} on{" "}
            {formatDate(issue.created_at)}
          </span>
        </div>
        {(ctxRoute || ctxPersona) && (
          <p className="text-xs text-muted-foreground">
            Filed against{" "}
            {ctxRoute ? (
              <Link
                to={ctxRoute}
                className="font-mono text-foreground hover:underline"
              >
                {ctxRoute}
              </Link>
            ) : (
              <span className="font-mono">?</span>
            )}
            {ctxPersona && (
              <> as <span className="font-mono">{ctxPersona}</span></>
            )}
          </p>
        )}
      </div>

      {ctxPin && <PinPreview pin={ctxPin} expandable />}

      {editing ? (
        <div className="space-y-2">
          <Textarea
            value={bodyDraft}
            onChange={(e) => setBodyDraft(e.target.value)}
            aria-label="Issue description"
            placeholder="Add a description (optional)"
            rows={5}
            className="text-sm leading-relaxed"
          />
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              onClick={() => updateContent.mutate({ title: titleDraft, body: bodyDraft })}
              disabled={!titleDraft.trim() || updateContent.isPending}
            >
              {updateContent.isPending ? "Saving..." : "Save"}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setEditing(false)}
              disabled={updateContent.isPending}
            >
              <X className="h-4 w-4 mr-1" /> Cancel
            </Button>
            {updateContent.isError && (
              <span className="text-xs text-destructive">
                {(updateContent.error as Error)?.message ?? "Couldn't save."}
              </span>
            )}
          </div>
        </div>
      ) : (
        issue.body && (
          <div className="text-sm whitespace-pre-wrap leading-relaxed">{issue.body}</div>
        )
      )}

      <Card>
        <CardContent className="p-0">
          <button
            type="button"
            onClick={() => setContextOpen((v) => !v)}
            className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-muted/40 transition-colors"
          >
            <span className="text-xs uppercase tracking-wide text-muted-foreground">
              Context
            </span>
            {contextOpen ? (
              <ChevronUp className="h-4 w-4 text-muted-foreground" />
            ) : (
              <ChevronDown className="h-4 w-4 text-muted-foreground" />
            )}
          </button>
          {contextOpen && (
            <div className="px-4 pb-4 space-y-2 text-xs">
              <ContextRow label="Module">
                {issue.moduleKey ? MODULE_BY_KEY[issue.moduleKey]?.name ?? "?" : "Unassigned"}
              </ContextRow>
              <ContextRow label="Route">
                <code className="font-mono">{(issue.context as any).route ?? "?"}</code>
                {(issue.context as any).route && (
                  <Link to={(issue.context as any).route as string} className="ml-2 inline-flex items-center gap-1 text-foreground">
                    <ExternalLink className="h-3 w-3" /> Open in prototype
                  </Link>
                )}
              </ContextRow>
              <ContextRow label="Persona">{(issue.context as any).persona ?? "?"}</ContextRow>
              <ContextRow label="Viewport">
                {(issue.context as any).viewport?.width}×{(issue.context as any).viewport?.height}
              </ContextRow>
              <ContextRow label="Build">{(issue.context as any).app_version ?? "?"}</ContextRow>
              <ContextRow label="Filed">{formatDate(issue.created_at)}</ContextRow>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <ControlField label="Status">
          <Select
            value={issue.status}
            onValueChange={(v) => updateStatus.mutate(v as IssueStatus)}
            disabled={isReadOnly}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              {STATUSES.map((s) => (
                <SelectItem key={s} value={s}>{STATUS_LABELS[s]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ControlField>
        <ControlField label="Severity">
          <Select
            value={issue.severity}
            onValueChange={(v) => updateSeverity.mutate(v as IssueSeverity)}
            disabled={isReadOnly}
          >
            <SelectTrigger className="h-8 text-xs capitalize"><SelectValue /></SelectTrigger>
            <SelectContent>
              {SEVERITIES.map((s) => (
                <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ControlField>
        <ControlField label="Assignee">
          <Select
            value={issue.assignee_id ?? "unassigned"}
            onValueChange={(v) =>
              updateAssignee.mutate(v === "unassigned" ? null : v)
            }
            disabled={isReadOnly}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {(membersQuery.data ?? []).map((p) => (
                <SelectItem key={p.id} value={p.id}>{p.display_name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ControlField>
        <ControlField label="Module">
          <Select
            value={issue.moduleKey || "none"}
            onValueChange={(v) => updateModule.mutate(v === "none" ? "" : v)}
            disabled={isReadOnly}
          >
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No module</SelectItem>
              {MODULES.map((m) => (
                <SelectItem key={m.key} value={m.key}>{m.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </ControlField>
      </div>

      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" disabled={isReadOnly}>
            Edit tags
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2">
          <div className="space-y-1">
            {(tagsQuery.data ?? []).map((tag) => {
              const on = tagIdsOnIssue.has(tag.id);
              return (
                <button
                  type="button"
                  key={tag.id}
                  onClick={() => toggleTag.mutate({ tagId: tag.id, on: !on })}
                  className={cn(
                    "w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm hover:bg-muted",
                    on && "bg-muted"
                  )}
                >
                  <span className="h-2 w-2 rounded-full" style={{ backgroundColor: tag.color }} />
                  <span className="flex-1 text-left">{tag.name}</span>
                  {on && <span className="text-xs text-muted-foreground">on</span>}
                </button>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>

      <div className="space-y-4 pt-4 border-t border-border">
        <h2 className="text-sm font-medium">Conversation</h2>
        <ul className="space-y-3">
          {issue.comments.map((c) => (
            <li key={c.id} className="flex gap-3">
              <div className="h-7 w-7 rounded-full bg-muted flex items-center justify-center text-xs flex-shrink-0">
                {(c.author?.display_name ?? "?").slice(0, 1).toUpperCase()}
              </div>
              <div className="flex-1 space-y-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-sm font-medium">{c.author?.display_name ?? "Unknown"}</span>
                  <span className="text-xs text-muted-foreground">
                    {new Date(c.created_at).toLocaleString()}
                  </span>
                </div>
                <p className="text-sm whitespace-pre-wrap leading-relaxed">{c.body}</p>
              </div>
            </li>
          ))}
          {issue.comments.length === 0 && (
            <li className="text-sm text-muted-foreground">No comments yet.</li>
          )}
        </ul>

        {canWrite && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!commentDraft.trim()) return;
              addComment.mutate();
            }}
            className="space-y-2"
          >
            <Textarea
              rows={3}
              placeholder="Add a comment"
              value={commentDraft}
              onChange={(e) => setCommentDraft(e.target.value)}
            />
            <div className="flex justify-end">
              <Button
                type="submit"
                size="sm"
                disabled={!commentDraft.trim() || addComment.isPending}
              >
                <Send className="h-3.5 w-3.5 mr-1.5" />
                {addComment.isPending ? "Posting..." : "Comment"}
              </Button>
            </div>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Delete this issue?"
        description={
          <>
            {issue.display_key} and all its comments will be permanently removed. This cannot be
            undone.
          </>
        }
        confirmLabel={deleteIssue.isPending ? "Deleting..." : "Delete"}
        destructive
        confirmDisabled={deleteIssue.isPending}
        cancelDisabled={deleteIssue.isPending}
        closeOnConfirm={false}
        onConfirm={() => deleteIssue.mutate()}
      >
        {deleteIssue.error && (
          <p className="text-xs text-destructive">{deleteIssue.error.message}</p>
        )}
      </ConfirmDialog>
    </div>
  );
};

const ControlField = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="space-y-1">
    <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
    {children}
  </div>
);

const ContextRow = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex items-start gap-3">
    <span className="text-muted-foreground w-16 flex-shrink-0">{label}</span>
    <span className="flex-1">{children}</span>
  </div>
);
