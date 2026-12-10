import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { useAuth } from "@/lib/auth";
import { useFeedbackProject } from "./useFeedbackProject";

export const useUnreadCount = () => {
  const { user } = useAuth();
  const { data: project } = useFeedbackProject();

  return useQuery({
    queryKey: ["feedback", "unreadCount", project?.id, user?.id],
    enabled: !!project && !!user,
    refetchInterval: 60_000,
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .schema("feedback")
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user!.id)
        .eq("project_id", project!.id)
        .is("read_at", null);
      if (error) throw error;
      return count ?? 0;
    },
  });
};
