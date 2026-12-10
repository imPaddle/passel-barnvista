import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { useFeedbackProject } from "./useFeedbackProject";

export const useIssueByKey = (displayKey: string | undefined) => {
  const { data: project } = useFeedbackProject();
  return useQuery({
    queryKey: ["feedback", "issueKey", project?.id, displayKey],
    enabled: !!project && !!displayKey,
    queryFn: async (): Promise<{ id: string } | null> => {
      const { data, error } = await supabase
        .schema("feedback")
        .from("issues")
        .select("id")
        .eq("project_id", project!.id)
        .eq("display_key", displayKey!)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
};
