import { useNavigate } from "react-router-dom";
import { FeedbackLayout } from "../components/FeedbackLayout";
import { IssueList } from "../components/IssueList";

export const Issues = () => {
  const navigate = useNavigate();

  return (
    <FeedbackLayout title="Issues">
      <div className="h-[calc(100vh-12rem)]">
        <IssueList
          onSelectIssue={(issue) =>
            navigate(`/feedback/${issue.display_key}`, { state: { from: "/feedback" } })
          }
          filterPersistKey="feedback:issues"
        />
      </div>
    </FeedbackLayout>
  );
};
