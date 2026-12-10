import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  KanbanSquare,
  ListChecks,
  MapPin,
  MessageSquarePlus,
  Monitor,
  Route as RouteIcon,
  Sparkles,
  UserRound,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { StatusPill, SeverityPill, STATUS_LABELS } from "../components/IssueStatusPill";
import type { IssueSeverity, IssueStatus } from "../lib/types";

/**
 * A static, illustrative walkthrough of the in-context feedback tracker, shown
 * in demo mode (no Supabase). It reuses the real status/severity pills and the
 * design tokens so it reads like the live product, but stores nothing and calls
 * no backend. Connect Supabase (docs/SETUP.md) to replace this with the real,
 * multi-user tracker.
 */

interface MockIssue {
  key: string;
  title: string;
  status: IssueStatus;
  severity: IssueSeverity;
  persona: string;
  route: string;
}

const MOCK_ISSUES: MockIssue[] = [
  { key: "PR-014", title: "Save button overlaps the total on mobile", status: "open", severity: "high", persona: "buyer", route: "/app/items/PR-002" },
  { key: "PR-013", title: "Export is missing the status column", status: "in_review", severity: "medium", persona: "admin", route: "/app/items" },
  { key: "PR-011", title: "Onboarding copy has a typo in step 2", status: "for_approval", severity: "low", persona: "buyer", route: "/app" },
  { key: "PR-009", title: "Add an empty state to search results", status: "resolved", severity: "low", persona: "buyer", route: "/app/items" },
  { key: "PR-008", title: "Date picker rejects valid 2026 dates", status: "open", severity: "medium", persona: "admin", route: "/app/settings" },
];

const STEPS = [
  { icon: MessageSquarePlus, title: "Capture", body: "A floating widget on every page. File an issue, drop a pin, or attach a screenshot without leaving the flow." },
  { icon: Sparkles, title: "Context", body: "Route, persona, viewport, and build are attached automatically, so every report is reproducible." },
  { icon: KanbanSquare, title: "Triage", body: "Browse as a list or a kanban board. Tag, assign, set severity, and comment as a team." },
  { icon: CheckCircle2, title: "Resolve", body: "Move an issue through review to Resolved; reporters are notified. Roles + RLS keep it scoped." },
];

const WIDGET_ACTIONS = [
  { icon: MessageSquarePlus, label: "New issue" },
  { icon: ListChecks, label: "Browse issues" },
  { icon: MapPin, label: "Pin a spot" },
];

const BOARD_COLUMNS: IssueStatus[] = ["open", "in_review", "for_approval", "resolved"];

const FeedbackPreview = () => (
  <div className="min-h-screen bg-background pt-12">
    <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-10">
      <PageHeader
        eyebrow="Feedback"
        title={
          <span className="inline-flex items-center gap-2 text-balance">
            In-context issue tracker
            <span className="rounded-full border border-info/40 bg-info/10 px-2 py-0.5 text-xs font-medium text-info">
              Preview
            </span>
          </span>
        }
        subtitle="File and triage feedback without leaving the app. This is a static preview of how it works — connect Supabase to run the real, multi-user tracker."
      />

      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          Everything below is illustrative and stores nothing. See{" "}
          <code className="text-foreground">docs/SETUP.md</code> to connect a Supabase backend and go live.
        </p>
        <Button asChild variant="outline" size="sm" className="shrink-0">
          <Link to="/catalog">
            Explore the components
            <ArrowRight className="ml-1.5 h-4 w-4" />
          </Link>
        </Button>
      </Card>

      {/* How it works */}
      <section className="mt-10">
        <SectionHeader>How it works</SectionHeader>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, i) => (
            <Card key={step.title} className="relative p-5">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand/10 text-brand">
                  <step.icon className="h-4 w-4" />
                </span>
                <span className="text-xs font-medium tabular-nums text-muted-foreground">
                  Step {i + 1}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-medium text-foreground">{step.title}</h3>
              <p className="mt-1 text-sm text-muted-foreground">{step.body}</p>
            </Card>
          ))}
        </div>
      </section>

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* The widget */}
        <section className="lg:col-span-1">
          <SectionHeader>The capture widget</SectionHeader>
          <Card className="mt-3 p-5">
            <p className="text-sm text-muted-foreground">
              Pinned to the bottom-right of every page. One tap to report from exactly where the
              issue is.
            </p>
            <div className="mt-4 space-y-2 rounded-xl border border-border bg-card p-3 shadow-sm">
              {WIDGET_ACTIONS.map((a) => (
                <div
                  key={a.label}
                  className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-foreground"
                >
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-brand-foreground">
                    <a.icon className="h-4 w-4" />
                  </span>
                  {a.label}
                </div>
              ))}
            </div>
          </Card>
        </section>

        {/* The queue */}
        <section className="lg:col-span-2">
          <SectionHeader>The issue queue</SectionHeader>
          <Card className="mt-3 divide-y divide-border p-0">
            {MOCK_ISSUES.map((issue) => (
              <div key={issue.key} className="flex items-start gap-3 p-4">
                <span className="mt-0.5 font-mono text-xs text-muted-foreground">{issue.key}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">{issue.title}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    <span className="font-mono">{issue.route}</span> · as {issue.persona}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <SeverityPill severity={issue.severity} />
                  <StatusPill status={issue.status} />
                </div>
              </div>
            ))}
          </Card>
        </section>
      </div>

      {/* The board */}
      <section className="mt-10">
        <SectionHeader>The board</SectionHeader>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {BOARD_COLUMNS.map((col) => {
            const cards = MOCK_ISSUES.filter((i) => i.status === col);
            return (
              <div key={col} className="rounded-xl border border-border bg-muted/30 p-3">
                <div className="flex items-center justify-between px-1 pb-2">
                  <span className="text-xs font-medium text-foreground">{STATUS_LABELS[col]}</span>
                  <span className="text-xs tabular-nums text-muted-foreground">{cards.length}</span>
                </div>
                <div className="space-y-2">
                  {cards.map((c) => (
                    <Card key={c.key} className="p-3">
                      <div className="font-mono text-xs text-muted-foreground">{c.key}</div>
                      <div className="mt-1 text-sm font-medium leading-snug text-foreground">{c.title}</div>
                      <div className="mt-2">
                        <SeverityPill severity={c.severity} />
                      </div>
                    </Card>
                  ))}
                  {cards.length === 0 && (
                    <p className="px-1 py-4 text-center text-xs text-muted-foreground">Nothing here</p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Context on every issue */}
      <section className="mt-10">
        <SectionHeader>Every issue carries its context</SectionHeader>
        <Card className="mt-3 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-muted-foreground">PR-014</span>
            <h3 className="text-base font-medium text-foreground">Save button overlaps the total on mobile</h3>
            <StatusPill status="open" />
            <SeverityPill severity="high" />
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {[
              { icon: RouteIcon, label: "Route", value: "/app/items/PR-002" },
              { icon: UserRound, label: "Persona", value: "buyer" },
              { icon: Monitor, label: "Viewport", value: "390 × 844" },
              { icon: Sparkles, label: "Build", value: "dev" },
            ].map((row) => (
              <div key={row.label} className="flex items-center gap-3 rounded-lg border border-border p-3">
                <row.icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="w-20 shrink-0 text-xs uppercase tracking-wide text-muted-foreground">
                  {row.label}
                </span>
                <span className="truncate font-mono text-sm text-foreground">{row.value}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm text-muted-foreground">
            Captured automatically at file time, so anyone picking up the issue can reproduce it
            exactly. Comments, assignee, tags, and status live alongside it.
          </p>
        </Card>
      </section>

      <Card className={cn("mt-10 flex flex-col items-start gap-3 p-6 sm:flex-row sm:items-center sm:justify-between")}>
        <div>
          <h3 className="text-sm font-medium text-foreground">Ready to collect real feedback?</h3>
          <p className="text-sm text-muted-foreground">
            Connect a Supabase project and this preview becomes the live tracker — roles, RLS,
            notifications, and all.
          </p>
        </div>
        <Button asChild variant="outline" className="shrink-0">
          <Link to="/">Back to home</Link>
        </Button>
      </Card>
    </div>
  </div>
);

export default FeedbackPreview;
