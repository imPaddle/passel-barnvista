import type { StatusTone } from "@/lib/status";

/**
 * Throwaway in-memory demo data for the example portal. Replace this whole file
 * with your prototype's real data (or wire it to Supabase). It's domain-neutral
 * on purpose — "items" stand in for whatever your app actually tracks.
 */

export type ItemStatus = "active" | "draft" | "review" | "archived";

export interface Item {
  id: string;
  name: string;
  owner: string;
  status: ItemStatus;
  amount: number;
  /** ISO date, yyyy-MM-dd. */
  updated: string;
  notes: string;
}

export const STATUS_META: Record<ItemStatus, { label: string; tone: StatusTone }> = {
  active: { label: "Active", tone: "success" },
  review: { label: "In review", tone: "info" },
  draft: { label: "Draft", tone: "muted" },
  archived: { label: "Archived", tone: "warning" },
};

export const STATUS_ORDER: ItemStatus[] = ["active", "review", "draft", "archived"];

export const ITEMS: Item[] = [
  { id: "PR-001", name: "Onboarding flow", owner: "Avery Chen", status: "active", amount: 12400, updated: "2026-08-14", notes: "First-run experience for new accounts." },
  { id: "PR-002", name: "Billing screen", owner: "Jordan Ellis", status: "review", amount: 8600, updated: "2026-08-16", notes: "Awaiting sign-off on the plan comparison." },
  { id: "PR-003", name: "Settings panel", owner: "Rowan Diaz", status: "draft", amount: 4300, updated: "2026-08-11", notes: "Rough layout only; copy still TODO." },
  { id: "PR-004", name: "Export report", owner: "Sam Park", status: "active", amount: 20750, updated: "2026-08-18", notes: "CSV and PDF export from the records table." },
  { id: "PR-005", name: "Team invites", owner: "Avery Chen", status: "review", amount: 6100, updated: "2026-08-15", notes: "Email invite + role assignment." },
  { id: "PR-006", name: "Legacy importer", owner: "Kai Nakamura", status: "archived", amount: 15200, updated: "2026-07-29", notes: "Superseded by the new export flow." },
  { id: "PR-007", name: "Notifications", owner: "Rowan Diaz", status: "draft", amount: 5400, updated: "2026-08-09", notes: "In-app + email; digest vs. realtime undecided." },
  { id: "PR-008", name: "Search revamp", owner: "Sam Park", status: "active", amount: 9800, updated: "2026-08-17", notes: "Typeahead across all records." },
];
