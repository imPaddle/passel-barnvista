import { useParams, useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { BackLink } from "@/components/BackLink";
import { StatusBadge } from "@/components/StatusBadge";
import { EditableCard, EditField } from "@/components/EditableCard";
import { ReadOnlyField } from "@/components/Field";
import { EmptyState } from "@/components/EmptyState";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/hooks/use-toast";
import { usePortal } from "./PortalLayout";
import { STATUS_META, STATUS_ORDER, type Item, type ItemStatus } from "./data";

const currency = (n: number) => `$${n.toLocaleString()}`;

const ItemDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { items, updateItem } = usePortal();
  const { toast } = useToast();

  const item = items.find((i) => i.id === id);

  if (!item) {
    return (
      <>
        <BackLink to="/app/items">Back to items</BackLink>
        <EmptyState
          title="Item not found"
          message="This item doesn't exist, or was removed."
          action={<Button onClick={() => navigate("/app/items")}>Back to items</Button>}
        />
      </>
    );
  }

  const save = (next: Item) => {
    updateItem(item.id, next);
    toast({ title: "Saved", description: `${next.name} was updated.` });
  };

  return (
    <>
      <BackLink to="/app/items">Back to items</BackLink>
      <PageHeader
        eyebrow={item.id}
        title={
          <span className="inline-flex items-center gap-3">
            {item.name}
            <StatusBadge tone={STATUS_META[item.status].tone} label={STATUS_META[item.status].label} />
          </span>
        }
        subtitle={`Last updated ${item.updated}`}
      />

      <div className="max-w-3xl">
        <EditableCard<Item>
          title="Details"
          hint="Edit the fields and Save; changes persist for the session."
          value={item}
          onSave={save}
          summary={(v) => (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <ReadOnlyField label="Name" value={v.name} />
              <ReadOnlyField label="Owner" value={v.owner} />
              <ReadOnlyField label="Amount" value={currency(v.amount)} numeric />
              <ReadOnlyField label="Status" value={STATUS_META[v.status].label} />
              <ReadOnlyField label="Notes" value={v.notes} wide />
            </div>
          )}
        >
          {(draft, set) => (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <EditField label="Name" value={draft.name} onChange={(name) => set({ name })} />
              <EditField label="Owner" value={draft.owner} onChange={(owner) => set({ owner })} />
              <EditField
                label="Amount"
                type="number"
                value={String(draft.amount)}
                onChange={(v) => set({ amount: Number(v) || 0 })}
              />
              <div>
                <Label className="text-xs">Status</Label>
                <Select value={draft.status} onValueChange={(s) => set({ status: s as ItemStatus })}>
                  <SelectTrigger className="mt-1.5">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {STATUS_ORDER.map((s) => (
                      <SelectItem key={s} value={s}>
                        {STATUS_META[s].label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="sm:col-span-2">
                <EditField label="Notes" value={draft.notes} onChange={(notes) => set({ notes })} />
              </div>
            </div>
          )}
        </EditableCard>
      </div>
    </>
  );
};

export default ItemDetail;
