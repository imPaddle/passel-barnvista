import { ReactNode } from "react";
import { NavLink } from "react-router-dom";
import { LayoutGrid, Tag, Users, KanbanSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAuth } from "@/lib/auth";
import { useCurrentMember } from "../hooks/useCurrentMember";
import { useUnreadCount } from "../hooks/useUnreadCount";

interface FeedbackLayoutProps {
  children: ReactNode;
  title?: string;
}

const navItem = (active: boolean) =>
  cn(
    "flex items-center gap-2 px-3 py-1.5 rounded-md text-sm transition-colors",
    active
      ? "bg-foreground text-background"
      : "text-muted-foreground hover:text-foreground hover:bg-muted"
  );

export const FeedbackLayout = ({ children, title }: FeedbackLayoutProps) => {
  const { session, signOut } = useAuth();
  const { data: member } = useCurrentMember();
  const { data: unread = 0 } = useUnreadCount();
  const isAdmin = member?.role === "admin";

  return (
    <div className="min-h-screen bg-background pt-12">
      <div className="border-b border-border bg-card">
        <div className="mx-auto max-w-6xl px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <h1 className="text-base font-semibold tracking-tight">
              {title ?? "Feedback"}
            </h1>
            <nav className="flex items-center gap-1">
              <NavLink to="/feedback" end className={({ isActive }) => navItem(isActive)}>
                <LayoutGrid className="h-4 w-4" />
                Issues
                {unread > 0 && (
                  <span className="ml-1 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-medium text-destructive-foreground">
                    {unread > 99 ? "99+" : unread}
                  </span>
                )}
              </NavLink>
              <NavLink to="/feedback/board" className={({ isActive }) => navItem(isActive)}>
                <KanbanSquare className="h-4 w-4" />
                Board
              </NavLink>
              {isAdmin && (
                <>
                  <NavLink to="/feedback/team" className={({ isActive }) => navItem(isActive)}>
                    <Users className="h-4 w-4" />
                    Team
                  </NavLink>
                  <NavLink to="/feedback/tags" className={({ isActive }) => navItem(isActive)}>
                    <Tag className="h-4 w-4" />
                    Tags
                  </NavLink>
                </>
              )}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground hidden sm:inline">
              {session?.user.email}
            </span>
            <Button variant="ghost" size="sm" onClick={signOut}>
              Sign out
            </Button>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
    </div>
  );
};
