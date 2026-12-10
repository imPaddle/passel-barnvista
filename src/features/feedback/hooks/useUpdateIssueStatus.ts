import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/client";
import type { IssueListItem } from "./useIssues";
import type { IssueStatus } from "../lib/types";

interface UpdateArgs {
  id: string;
  status: IssueStatus;
}

// Moves an issue to a new status with an optimistic cache update so the board
// reflects the drop immediately, then reconciles on settle.
export const useUpdateIssueStatus = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ id, status }: UpdateArgs) => {
      const { error } = await supabase
        .schema("feedback")
        .from("issues")
        .update({ status })
        .eq("id", id);
      if (error) throw error;
    },
    onMutate: async ({ id, status }: UpdateArgs) => {
      await queryClient.cancelQueries({ queryKey: ["feedback", "issues"] });
      const previous = queryClient.getQueriesData<IssueListItem[]>({
        queryKey: ["feedback", "issues"],
      });
      queryClient.setQueriesData<IssueListItem[]>(
        { queryKey: ["feedback", "issues"] },
        (old) =>
          Array.isArray(old) ? old.map((i) => (i.id === id ? { ...i, status } : i)) : old
      );
      return { previous };
    },
    onError: (_err, _vars, ctx) => {
      ctx?.previous?.forEach(([key, data]) => queryClient.setQueryData(key, data));
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["feedback", "issues"] });
    },
  });
};
