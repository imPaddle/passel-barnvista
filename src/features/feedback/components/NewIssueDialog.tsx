import { useState, useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { supabase } from "../lib/client";
import { captureContext } from "../lib/context";
import { MODULES, moduleForRoute } from "../lib/modules";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import { useAuth } from "@/lib/auth";
import { PinPreview } from "./PinPreview";
import type { PinData } from "../lib/pin";
import type { IssueSeverity, Tag } from "../lib/types";

interface NewIssueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  pin?: PinData | null;
}

const SEVERITIES: { value: IssueSeverity; label: string }[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];

export const NewIssueDialog = ({ open, onOpenChange, pin }: NewIssueDialogProps) => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { data: project } = useFeedbackProject();

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [severity, setSeverity] = useState<IssueSeverity>("medium");
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [context, setContext] = useState(captureContext());
  // The module the issue belongs to. Defaults to the one derived from the
  // route, but the reporter can override it (a page can host more than one
  // product area). "" means no module.
  const [moduleKey, setModuleKey] = useState<string>("");

  // Refresh the context snapshot whenever the dialog opens, since the user
  // may have navigated since the last open, and reset the module default.
  useEffect(() => {
    if (open) {
      const c = captureContext();
      setContext(c);
      setModuleKey(moduleForRoute(c.route)?.key ?? "");
    }
  }, [open]);

  const tagsQuery = useQuery({
    queryKey: ["feedback", "tags", project?.id],
    enabled: !!project && open,
    queryFn: async (): Promise<Tag[]> => {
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

  const reset = () => {
    setTitle("");
    setBody("");
    setSeverity("medium");
    setSelectedTagIds([]);
  };

  const submit = useMutation({
    mutationFn: async () => {
      if (!project || !user) throw new Error("Missing project or user");
      const fullContext = {
        ...context,
        ...(pin ? { pin } : {}),
        ...(moduleKey ? { moduleKey } : {}),
      };
      const { data: issue, error } = await supabase
        .schema("feedback")
        .from("issues")
        .insert({
          project_id: project.id,
          title: title.trim(),
          body: body.trim() || null,
          severity,
          author_id: user.id,
          context: fullContext,
        })
        .select("*")
        .single();
      if (error) throw error;

      if (selectedTagIds.length > 0 && issue) {
        const rows = selectedTagIds.map((tag_id) => ({
          issue_id: issue.id,
          tag_id,
        }));
        const { error: tagErr } = await supabase
          .schema("feedback")
          .from("issue_tags")
          .insert(rows);
        if (tagErr) throw tagErr;
      }
      return issue;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "issues"] });
      reset();
      onOpenChange(false);
    },
  });

  const toggleTag = (id: string) => {
    setSelectedTagIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{pin ? "Pin an issue" : "New issue"}</DialogTitle>
          <DialogDescription>
            Filed against <span className="font-mono">{context.route}</span>
            {context.persona !== "none" && (
              <> as <span className="font-mono">{context.persona}</span></>
            )}.
          </DialogDescription>
        </DialogHeader>

        {pin && (
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-wide text-muted-foreground">
              Pinned location
            </p>
            <PinPreview pin={pin} className="max-h-64" />
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) return;
            submit.mutate();
          }}
          className="space-y-4"
        >
          <div className="space-y-1.5">
            <Label htmlFor="issue-title">Title</Label>
            <Input
              id="issue-title"
              autoFocus
              required
              placeholder="What did you notice?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="issue-body">Details (optional)</Label>
            <Textarea
              id="issue-body"
              rows={4}
              placeholder="Steps to reproduce, screenshot URL, expected vs. actual..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide">Severity</Label>
              <div className="flex gap-1">
                {SEVERITIES.map((s) => (
                  <button
                    key={s.value}
                    type="button"
                    onClick={() => setSeverity(s.value)}
                    className={cn(
                      "flex-1 px-2 py-1.5 rounded-md text-xs font-medium transition-colors border",
                      severity === s.value
                        ? "bg-foreground text-background border-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wide">Module</Label>
              <Select
                value={moduleKey || "none"}
                onValueChange={(v) => setModuleKey(v === "none" ? "" : v)}
              >
                <SelectTrigger className="h-[34px] text-sm">
                  <SelectValue placeholder="Select module" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No module</SelectItem>
                  {MODULES.map((m) => (
                    <SelectItem key={m.key} value={m.key}>
                      {m.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wide">Tags</Label>
            <div className="flex flex-wrap gap-1.5">
              {(tagsQuery.data ?? []).map((tag) => {
                const active = selectedTagIds.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    className={cn(
                      "px-2 py-1 rounded-full text-xs flex items-center gap-1.5 border transition-colors",
                      active
                        ? "border-foreground bg-foreground text-background"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <span
                      className="h-2 w-2 rounded-full flex-shrink-0"
                      style={{ backgroundColor: tag.color }}
                      aria-hidden
                    />
                    {tag.name}
                  </button>
                );
              })}
              {!tagsQuery.data?.length && (
                <span className="text-xs text-muted-foreground">No tags defined.</span>
              )}
            </div>
          </div>

          {submit.error && (
            <p className="text-xs text-destructive">{submit.error.message}</p>
          )}

          <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={!title.trim() || submit.isPending}>
              {submit.isPending ? "Filing..." : "File issue"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
