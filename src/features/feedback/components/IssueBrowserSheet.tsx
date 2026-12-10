import { useState, useEffect } from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { IssueList } from "./IssueList";
import { IssueDetail } from "./IssueDetail";

interface IssueBrowserSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/**
 * Right-side slide-out for browsing existing issues without leaving the
 * prototype page. Stack-mode: list → detail in the same panel.
 */
export const IssueBrowserSheet = ({ open, onOpenChange }: IssueBrowserSheetProps) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Reset to list when the sheet closes.
  useEffect(() => {
    if (!open) setSelectedId(null);
  }, [open]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl p-0 flex flex-col">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>{selectedId ? "Issue" : "Issues"}</SheetTitle>
        </SheetHeader>
        <div className="flex-1 overflow-y-auto px-5 py-4">
          {selectedId ? (
            <IssueDetail issueId={selectedId} onBack={() => setSelectedId(null)} />
          ) : (
            <div className="h-full">
              <IssueList
                compact
                filterPersistKey="feedback:sheet"
                onSelectIssue={(issue) => setSelectedId(issue.id)}
              />
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
};
