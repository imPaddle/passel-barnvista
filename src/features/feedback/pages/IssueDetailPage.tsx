import { useLocation, useNavigate, useParams } from "react-router-dom";
import { FeedbackLayout } from "../components/FeedbackLayout";
import { IssueDetail } from "../components/IssueDetail";
import { useIssueByKey } from "../hooks/useIssueByKey";

export const IssueDetailPage = () => {
  const { key } = useParams<{ key: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  // Return to whichever view opened this issue (list or board); default to list.
  const backTo = (location.state as { from?: string } | null)?.from ?? "/feedback";
  const lookup = useIssueByKey(key);

  return (
    <FeedbackLayout title={key ?? "Issue"}>
      {lookup.isLoading && <p className="text-sm text-muted-foreground">Loading...</p>}
      {lookup.data === null && (
        <p className="text-sm text-muted-foreground">Issue not found.</p>
      )}
      {lookup.data?.id && (
        <IssueDetail issueId={lookup.data.id} onBack={() => navigate(backTo)} />
      )}
    </FeedbackLayout>
  );
};
