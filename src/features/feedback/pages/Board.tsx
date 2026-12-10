import { useNavigate } from "react-router-dom";
import { FeedbackLayout } from "../components/FeedbackLayout";
import { IssueBoard } from "../components/IssueBoard";
import { useCurrentMember } from "../hooks/useCurrentMember";

export const Board = () => {
  const navigate = useNavigate();
  const { data: member, isLoading } = useCurrentMember();
  const isAdmin = member?.role === "admin";

  return (
    <FeedbackLayout title="Board">
      {isLoading ? (
        <p className="text-sm text-muted-foreground px-1 py-4">Loading...</p>
      ) : (
        <>
          {!isAdmin && (
            <p className="mb-4 text-xs text-muted-foreground">
              View only. Drag-to-change status is available to project admins.
            </p>
          )}
          <IssueBoard
            readOnly={!isAdmin}
            onSelectIssue={(issue) =>
              navigate(`/feedback/${issue.display_key}`, { state: { from: "/feedback/board" } })
            }
          />
        </>
      )}
    </FeedbackLayout>
  );
};
