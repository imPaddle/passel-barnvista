import { ReactNode } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

/**
 * Shared confirmation modal for "are you sure?" actions across the portals
 * (e.g. starting an application over, resetting a demo, canceling a pending
 * transaction, declining an application with a reason). Keeps confirm/cancel
 * affordances and copy consistent, so every confirm/decline/delete flows through
 * one component rather than a hand-rolled Dialog or a raw AlertDialog.
 *
 * Controlled: the parent owns `open`. `onConfirm` fires on the confirm button and
 * the dialog closes itself afterward (unless `closeOnConfirm` is false, e.g. an
 * async action that closes on its own success). `children` render as an optional
 * body between the description and the footer (a reason field, an error line).
 */
export const ConfirmDialog = ({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  destructive = false,
  confirmDisabled = false,
  cancelDisabled = false,
  closeOnConfirm = true,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  /** Style the confirm action as destructive (irreversible) when true. */
  destructive?: boolean;
  /** Disable the confirm button (e.g. a required field is empty, or a request is in flight). */
  confirmDisabled?: boolean;
  /** Disable the cancel button (e.g. while an async confirm is in flight). */
  cancelDisabled?: boolean;
  /** Keep the dialog open after confirm; the caller closes it (e.g. on async success). */
  closeOnConfirm?: boolean;
  onConfirm: () => void;
  /** Optional body between the description and the footer (reason field, error line, etc.). */
  children?: ReactNode;
}) => (
  <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        {description && <DialogDescription>{description}</DialogDescription>}
      </DialogHeader>
      {children}
      <DialogFooter>
        <Button variant="outline" disabled={cancelDisabled} onClick={() => onOpenChange(false)}>
          {cancelLabel}
        </Button>
        <Button
          variant={destructive ? "destructive" : "default"}
          disabled={confirmDisabled}
          onClick={() => {
            onConfirm();
            if (closeOnConfirm) onOpenChange(false);
          }}
        >
          {confirmLabel}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
);
