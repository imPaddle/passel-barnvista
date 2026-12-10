// Absolute issue date, e.g. "Jun 23, 2026". Shared across the list, board, and
// detail views so the created date reads the same everywhere.
export const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
