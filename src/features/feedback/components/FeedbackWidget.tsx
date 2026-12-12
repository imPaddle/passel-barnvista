import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { MessageSquarePlus, ListChecks, MapPin, KanbanSquare, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useUnreadCount } from "../hooks/useUnreadCount";
import { NewIssueDialog } from "./NewIssueDialog";
import { IssueBrowserSheet } from "./IssueBrowserSheet";
import { PinOverlay } from "./PinOverlay";
import type { PinData } from "../lib/pin";

// Routes that should not show the widget. /feedback owns its own UI;
// adding the widget there is noisy and would let people file issues
// against the feedback portal itself.
const HIDDEN_PREFIXES = ["/feedback"];

export const FeedbackWidget = () => {
  const { session } = useAuth();
  const { data: member } = useCurrentMember();
  const { data: unread = 0 } = useUnreadCount();
  const location = useLocation();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [newOpen, setNewOpen] = useState(false);
  const [browseOpen, setBrowseOpen] = useState(false);
  const [pinning, setPinning] = useState(false);
  const [pendingPin, setPendingPin] = useState<PinData | null>(null);

  const hidden = HIDDEN_PREFIXES.some((p) => location.pathname.startsWith(p));
  if (hidden || !session) return null;

  const canWrite = member?.role === "admin" || member?.role === "member";
  const isAdmin = member?.role === "admin";

  return (
    <>
      <div
        data-pin-ignore
        className="fixed bottom-20 right-4 z-50 flex flex-col items-end gap-2 lg:bottom-6 lg:right-6"
      >
        {menuOpen && (
          <div className="flex flex-col gap-2 mb-1">
            {canWrite && (
              <ActionPill
                icon={<MapPin className="h-4 w-4" />}
                label="Pin an issue"
                onClick={() => {
                  setPinning(true);
                  setMenuOpen(false);
                }}
              />
            )}
            <ActionPill
              icon={<ListChecks className="h-4 w-4" />}
              label="Browse issues"
              onClick={() => {
                setBrowseOpen(true);
                setMenuOpen(false);
              }}
            />
            {isAdmin && (
              <ActionPill
                icon={<KanbanSquare className="h-4 w-4" />}
                label="Open board"
                onClick={() => {
                  setMenuOpen(false);
                  navigate("/feedback/board");
                }}
              />
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => setMenuOpen((m) => !m)}
          aria-label={menuOpen ? "Close feedback menu" : "Open feedback menu"}
          className={cn(
            "relative h-12 w-12 rounded-full shadow-lg flex items-center justify-center transition-colors",
            menuOpen
              ? "bg-muted text-foreground"
              : "bg-foreground text-background hover:opacity-90"
          )}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <MessageSquarePlus className="h-5 w-5" />}
          {!menuOpen && unread > 0 && (
            <span className="absolute -top-1 -right-1 inline-flex h-5 min-w-[1.25rem] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground border-2 border-background">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      </div>

      {pinning && (
        <PinOverlay
          onCancel={() => setPinning(false)}
          onPinned={(data) => {
            setPinning(false);
            setPendingPin(data);
            setNewOpen(true);
          }}
        />
      )}

      <NewIssueDialog
        open={newOpen}
        onOpenChange={(o) => {
          setNewOpen(o);
          if (!o) setPendingPin(null);
        }}
        pin={pendingPin}
      />
      <IssueBrowserSheet open={browseOpen} onOpenChange={setBrowseOpen} />
    </>
  );
};

interface ActionPillProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
}

const ActionPill = ({ icon, label, onClick }: ActionPillProps) => (
  <button
    type="button"
    onClick={onClick}
    className="flex items-center gap-2 px-3 py-2 rounded-full bg-card text-foreground shadow-md border border-border text-sm hover:bg-muted transition-colors"
  >
    {icon}
    {label}
  </button>
);
