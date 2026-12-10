import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { useAuth } from "@/lib/auth";
import { useFeedbackProject } from "./useFeedbackProject";
import type { ProjectMember } from "../lib/types";

export const useCurrentMember = () => {
  const { user } = useAuth();
  const { data: project } = useFeedbackProject();

  return useQuery({
    queryKey: ["feedback", "currentMember", project?.id, user?.id],
    enabled: !!project && !!user,
    queryFn: async (): Promise<ProjectMember | null> => {
      const { data, error } = await supabase
        .schema("feedback")
        .from("project_members")
        .select("*")
        .eq("project_id", project!.id)
        .eq("user_id", user!.id)
        .maybeSingle();
      if (error) throw error;
      return (data as ProjectMember | null) ?? null;
    },
  });
};
