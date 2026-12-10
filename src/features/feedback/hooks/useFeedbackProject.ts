import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import { feedbackConfig } from "../feedback.config";
import type { Project } from "../lib/types";

export const useFeedbackProject = () =>
  useQuery({
    queryKey: ["feedback", "project", feedbackConfig.projectSlug],
    queryFn: async (): Promise<Project> => {
      const { data, error } = await supabase
        .schema("feedback")
        .from("projects")
        .select("*")
        .eq("slug", feedbackConfig.projectSlug)
        .single();
      if (error) throw error;
      return data as Project;
    },
    staleTime: 5 * 60 * 1000,
  });
