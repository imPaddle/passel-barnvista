import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ConfirmDialog,
} from "@/components/ConfirmDialog";
import { Pencil, Trash2 } from "lucide-react";
import { supabase } from "../lib/client";
import { useFeedbackProject } from "../hooks/useFeedbackProject";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { FeedbackLayout } from "../components/FeedbackLayout";
import type { Tag } from "../lib/types";

const PRESET_COLORS = [
  "#ef4444", "#f97316", "#eab308", "#14b8a6",
  "#0ea5e9", "#3b82f6", "#a855f7", "#ec4899",
  "#64748b", "#22c55e",
];

interface TagFormValues {
  name: string;
  color: string;
  description: string;
}

const blankForm = (): TagFormValues => ({
  name: "",
  color: PRESET_COLORS[0],
  description: "",
});

export const Tags = () => {
  const queryClient = useQueryClient();
  const { data: project } = useFeedbackProject();
  const { data: currentMember } = useCurrentMember();
  const isAdmin = currentMember?.role === "admin";

  const [createForm, setCreateForm] = useState<TagFormValues>(blankForm());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<TagFormValues>(blankForm());
  const [deleteTag, setDeleteTag] = useState<Tag | null>(null);

  const tagsQuery = useQuery({
    queryKey: ["feedback", "tags", project?.id],
    enabled: !!project,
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

  const createMutation = useMutation({
    mutationFn: async (values: TagFormValues) => {
      if (!project) throw new Error("No project");
      const { error } = await supabase
        .schema("feedback")
        .from("tags")
        .insert({
          project_id: project.id,
          name: values.name.trim(),
          color: values.color,
          description: values.description.trim() || null,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "tags", project?.id] });
      setCreateForm(blankForm());
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, values }: { id: string; values: TagFormValues }) => {
      const { error } = await supabase
        .schema("feedback")
        .from("tags")
        .update({
          name: values.name.trim(),
          color: values.color,
          description: values.description.trim() || null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "tags", project?.id] });
      setEditingId(null);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .schema("feedback")
        .from("tags")
        .delete()
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "tags", project?.id] });
    },
  });

  const startEdit = (tag: Tag) => {
    setEditingId(tag.id);
    setEditForm({
      name: tag.name,
      color: tag.color,
      description: tag.description ?? "",
    });
  };

  return (
    <FeedbackLayout title="Tags">
      <div className="space-y-6">
        {isAdmin ? (
          <Card>
            <CardContent className="p-5 space-y-4">
              <div className="space-y-1">
                <h2 className="text-sm font-medium">New tag</h2>
                <p className="text-xs text-muted-foreground">
                  Members will be able to apply this tag to issues right away.
                </p>
              </div>
              <TagForm
                values={createForm}
                onChange={setCreateForm}
                onSubmit={() => createMutation.mutate(createForm)}
                submitLabel={createMutation.isPending ? "Creating..." : "Create tag"}
                disabled={createMutation.isPending || !createForm.name.trim()}
                error={createMutation.error?.message ?? null}
              />
            </CardContent>
          </Card>
        ) : (
          <p className="text-sm text-muted-foreground">
            Only admins can manage tags. Talk to your project admin to add one.
          </p>
        )}

        <Card>
          <CardContent className="p-0">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between">
              <h2 className="text-sm font-medium">Tags</h2>
              <span className="text-xs text-muted-foreground">
                {tagsQuery.data?.length ?? 0}
              </span>
            </div>
            <ul className="divide-y divide-border">
              {(tagsQuery.data ?? []).map((tag) => {
                const isEditing = editingId === tag.id;
                return (
                  <li key={tag.id} className="px-5 py-3">
                    {isEditing ? (
                      <div className="space-y-3">
                        <TagForm
                          values={editForm}
                          onChange={setEditForm}
                          onSubmit={() =>
                            updateMutation.mutate({ id: tag.id, values: editForm })
                          }
                          submitLabel={updateMutation.isPending ? "Saving..." : "Save"}
                          disabled={updateMutation.isPending || !editForm.name.trim()}
                          error={updateMutation.error?.message ?? null}
                        />
                        <Button variant="ghost" size="sm" onClick={() => setEditingId(null)}>
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-4">
                        <span
                          className="h-4 w-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: tag.color }}
                          aria-hidden
                        />
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium">{tag.name}</div>
                          {tag.description && (
                            <div className="text-xs text-muted-foreground truncate">
                              {tag.description}
                            </div>
                          )}
                        </div>
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => startEdit(tag)}
                              aria-label="Edit tag"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Delete tag"
                              onClick={() => setDeleteTag(tag)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
              {!tagsQuery.data?.length && (
                <li className="px-5 py-6 text-sm text-muted-foreground">No tags yet.</li>
              )}
            </ul>
          </CardContent>
        </Card>
      </div>

      <ConfirmDialog
        open={!!deleteTag}
        onOpenChange={(o) => !o && setDeleteTag(null)}
        title={deleteTag ? `Delete ${deleteTag.name}?` : ""}
        description="This removes the tag from every issue it's applied to."
        confirmLabel="Delete"
        destructive
        onConfirm={() => {
          if (deleteTag) deleteMutation.mutate(deleteTag.id);
        }}
      />
    </FeedbackLayout>
  );
};

interface TagFormProps {
  values: TagFormValues;
  onChange: (next: TagFormValues) => void;
  onSubmit: () => void;
  submitLabel: string;
  disabled: boolean;
  error: string | null;
}

const TagForm = ({ values, onChange, onSubmit, submitLabel, disabled, error }: TagFormProps) => (
  <form
    onSubmit={(e) => {
      e.preventDefault();
      onSubmit();
    }}
    className="space-y-3"
  >
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <div className="space-y-1.5">
        <Label htmlFor="tag-name" className="text-xs uppercase tracking-wide">
          Name
        </Label>
        <Input
          id="tag-name"
          placeholder="bug"
          value={values.name}
          onChange={(e) => onChange({ ...values, name: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label className="text-xs uppercase tracking-wide">Color</Label>
        <div className="flex items-center gap-2 flex-wrap">
          {PRESET_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              onClick={() => onChange({ ...values, color: c })}
              className={`h-6 w-6 rounded-full border-2 transition-transform ${
                values.color === c ? "border-foreground scale-110" : "border-transparent"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
        </div>
      </div>
    </div>
    <div className="space-y-1.5">
      <Label htmlFor="tag-description" className="text-xs uppercase tracking-wide">
        Description (optional)
      </Label>
      <Input
        id="tag-description"
        placeholder="When to use this tag"
        value={values.description}
        onChange={(e) => onChange({ ...values, description: e.target.value })}
      />
    </div>
    {error && <p className="text-xs text-destructive">{error}</p>}
    <Button type="submit" disabled={disabled}>
      {submitLabel}
    </Button>
  </form>
);
