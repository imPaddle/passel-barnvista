import { useState, type ReactNode } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Check, Pencil, X } from "lucide-react";

/**
 * A card whose fields switch between reading and editing in place. Editing is an
 * explicit mode with Save and Cancel rather than always-live inputs: these are
 * customer records of account, and an accidental keystroke should not change one.
 *
 * `summary` renders the read-only view; `children` renders the edit form against
 * a working draft (`set` patches it). The draft resets to `value` each time
 * editing starts, so Cancel discards cleanly and Save commits `onSave(draft)`.
 */
export const EditableCard = <T,>({
  title,
  hint,
  value,
  onSave,
  children,
  summary,
}: {
  title: string;
  hint?: string;
  value: T;
  onSave: (next: T) => void;
  /** Renders the edit form against the draft. */
  children: (draft: T, set: (patch: Partial<T>) => void) => ReactNode;
  /** Renders the read-only view. */
  summary: (value: T) => ReactNode;
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<T>(value);

  const start = () => {
    setDraft(value);
    setEditing(true);
  };
  const save = () => {
    onSave(draft);
    setEditing(false);
  };

  return (
    <Card className="p-6">
      <div className="mb-4 flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium uppercase tracking-wider text-muted-foreground">
            {title}
          </h2>
          {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
        </div>
        {editing ? (
          <div className="flex flex-shrink-0 gap-2">
            <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
              <X className="h-4 w-4 mr-1.5" />
              Cancel
            </Button>
            <Button size="sm" onClick={save}>
              <Check className="h-4 w-4 mr-1.5" />
              Save
            </Button>
          </div>
        ) : (
          <Button variant="outline" size="sm" className="flex-shrink-0" onClick={start}>
            <Pencil className="h-4 w-4 mr-1.5" />
            Edit
          </Button>
        )}
      </div>
      {editing
        ? children(draft, (patch) => setDraft((d) => ({ ...d, ...patch })))
        : summary(value)}
    </Card>
  );
};

/** A label stacked over a text input, for the edit mode of an EditableCard. */
export const EditField = ({
  label,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  type?: string;
}) => (
  <div>
    <Label className="text-xs">{label}</Label>
    <Input
      type={type}
      className="mt-1.5"
      value={value}
      onChange={(e) => onChange(e.target.value)}
    />
  </div>
);
