import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  ClipboardCheck,
  FileCheck2,
  GraduationCap,
  LayoutGrid,
  MessageSquare,
  PlugZap,
  Users,
  Video,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { AppLogo } from "@/components/AppLogo";
import { SectionHeader } from "@/components/SectionHeader";
import { ReadOnlyField } from "@/components/Field";
import { SelectTile } from "@/components/SelectTile";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSupabaseConfigured } from "@/lib/supabase";
import { authEnabled } from "@/lib/auth";
import { showInternalNav } from "@/lib/internalNav";
import type { StatusTone } from "@/lib/status";

const env = import.meta.env;
const feedbackSlug = (env.VITE_FEEDBACK_PROJECT_SLUG as string | undefined) ?? "passel-barnvista";

const mode: "demo" | "connected" | "auth" = !isSupabaseConfigured
  ? "demo"
  : authEnabled
    ? "auth"
    : "connected";

const STATUS: Record<typeof mode, { tone: StatusTone; title: string; body: string }> = {
  demo: {
    tone: "info",
    title: "Running in demo mode",
    body: "No Supabase configured, so the feedback tracker shows a static preview. Everything else works. See docs/SETUP.md to connect it.",
  },
  connected: {
    tone: "success",
    title: "Feedback tracker connected",
    body: "Supabase is live and the in-context feedback tracker is on. Sign-in is not required to view the prototype.",
  },
  auth: {
    tone: "success",
    title: "Connected and gated",
    body: "Supabase is live and sign-in is required. You're viewing this because you're signed in.",
  },
};

/**
 * The areas the prototype covers, in build order (plan/build-spec.md). Each is
 * shown as "Being built" until its build chat lands the screens and sets
 * `built: true`. `to` opens the route (a placeholder until then).
 */
const AREAS: { icon: LucideIcon; title: string; body: string; chat: string; to?: string; built?: boolean }[] = [
  {
    icon: GraduationCap,
    title: "My training",
    body: "What is due, and taking a training: video, in-video questions, end test.",
    chat: "B",
    to: "/training",
  },
  {
    icon: Video,
    title: "Create a training",
    body: "Upload, transcripts, question points, test, assign and publish on one screen.",
    chat: "C",
    to: "/training/new",
  },
  {
    icon: Users,
    title: "People and schedule",
    body: "Roster from the weekly import, groups, onboarding, expiration and in-person attendance.",
    chat: "D",
    to: "/people",
  },
  {
    icon: Wrench,
    title: "Work orders and alerts",
    body: "Active and archived work orders, the notification directory, and alert previews.",
    chat: "E",
    to: "/work-orders",
  },
  {
    icon: FileCheck2,
    title: "SOPs and sign-off",
    body: "SOP and SDS library with versions; publish an update and track who signed.",
    chat: "F",
    to: "/sops",
  },
  {
    icon: BarChart3,
    title: "Dashboards and reports",
    body: "Compliance scoped to the viewer, group filters and exports.",
    chat: "G",
    to: "/dashboards",
  },
];

/**
 * The internal launcher (`/launcher`, linked from the Demo menu on the dev
 * server only). The Demo tab lists the prototype's areas and opens each one; the
 * Welcome tab is internal reference. The prototype's own Home is the role-based
 * screen at `/` (src/screens/home).
 */
const Home = () => {
  const navigate = useNavigate();
  const status = STATUS[mode];

  return (
    <div className="min-h-screen bg-background pt-12">
      <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-10">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <AppLogo mark="barnvista" className="h-5 sm:h-7" />
              <span aria-hidden className="h-7 w-px shrink-0 bg-border" />
              <AppLogo mark="passel" className="h-8 sm:h-10" />
            </div>
            <h1 className="mt-4 text-2xl font-medium tracking-tight text-foreground text-balance">
              BarnVista for Passel Farms
            </h1>
            <p className="mt-1 max-w-2xl text-balance text-sm text-muted-foreground">
              A clickable prototype of a modernized BarnVista: training, SOP sign-off, work order
              alerts and dashboards. All people, sites, records and numbers shown are invented.
            </p>
          </div>
          <StatusBadge tone="warning" label="Prototype" className="self-start sm:self-center" />
        </header>

        <Tabs defaultValue="demo">
          {showInternalNav && (
            <TabsList>
              <TabsTrigger value="demo">Demo</TabsTrigger>
              <TabsTrigger value="welcome">Welcome</TabsTrigger>
            </TabsList>
          )}

          {/* ---- Demo ---- */}
          <TabsContent value="demo" className="mt-6">
            <SectionHeader>What this prototype covers</SectionHeader>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {AREAS.map(({ icon: Icon, title, body, chat, to, built }, i) => {
                const inner = (
                  <span className="flex h-full flex-col gap-3">
                    <span className="flex items-start justify-between gap-2">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="flex items-center gap-2">
                        {!built && <StatusBadge tone="muted" label="Being built" />}
                        {to && (
                          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        )}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="block font-medium text-foreground">{title}</span>
                      <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
                    </span>
                    {showInternalNav && (
                      <span className="mt-auto text-xs text-muted-foreground">Build chat {chat}</span>
                    )}
                  </span>
                );
                return (
                  <li
                    key={title}
                    className="animate-fade-in motion-reduce:animate-none"
                    style={{ animationDelay: `${i * 50}ms`, animationFillMode: "backwards" }}
                  >
                    {to ? (
                      <SelectTile onClick={() => navigate(to)} className="h-full w-full bg-card">
                        {inner}
                      </SelectTile>
                    ) : (
                      <div className="h-full rounded-xl border border-border bg-card p-4">{inner}</div>
                    )}
                  </li>
                );
              })}
            </ul>

            <Card className="mt-6 flex items-start gap-3 border-gold/40 bg-gold-light p-4">
              <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
              <p className="text-sm text-foreground">
                Each screen will be shown two ways: <span className="font-medium">Today</span>, the
                current BarnVista screen as it works now, and{" "}
                <span className="font-medium">Modernized</span>, the redesigned version, at laptop
                and phone width.
              </p>
            </Card>

            <div className="mt-6">
              <SelectTile onClick={() => navigate("/feedback")} className="w-full bg-card sm:w-auto">
                <span className="flex items-center gap-3">
                  <MessageSquare className="h-5 w-5 text-brand" />
                  <span className="font-medium text-foreground">
                    {isSupabaseConfigured ? "Open the feedback tracker" : "Preview the feedback tracker"}
                  </span>
                  <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                </span>
              </SelectTile>
            </div>
          </TabsContent>

          {/* ---- Welcome (internal; dev server only) ---- */}
          {showInternalNav && (
            <TabsContent value="welcome" className="mt-6">
              <Card className="flex items-start gap-3 p-4">
                <PlugZap className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <div className="flex-1 text-sm">
                  <div className="flex items-center gap-2">
                    <p className="font-medium text-foreground">{status.title}</p>
                    <StatusBadge tone={status.tone} label={mode === "demo" ? "Demo" : "Live"} />
                  </div>
                  <p className="text-muted-foreground">{status.body}</p>
                </div>
              </Card>

              <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
                <div>
                  <SectionHeader>Current configuration</SectionHeader>
                  <Card className="mt-3 p-5">
                    <div className="grid grid-cols-2 gap-4">
                      <ReadOnlyField label="Product" value="BarnVista" />
                      <ReadOnlyField label="Client" value="Passel Farms" />
                      <ReadOnlyField
                        label="Backend"
                        value={
                          <StatusBadge
                            tone={isSupabaseConfigured ? "success" : "muted"}
                            label={isSupabaseConfigured ? "Supabase" : "Demo (none)"}
                          />
                        }
                      />
                      <ReadOnlyField label="Feedback project" value={feedbackSlug} mono />
                    </div>
                    <p className="mt-4 text-xs text-muted-foreground">
                      Set via <code className="text-foreground">VITE_*</code> vars in{" "}
                      <code className="text-foreground">.env</code>. See{" "}
                      <code className="text-foreground">.env.example</code>.
                    </p>
                  </Card>

                  <SelectTile onClick={() => navigate("/catalog")} className="mt-3 w-full bg-card">
                    <span className="flex items-center gap-3">
                      <LayoutGrid className="h-5 w-5 text-brand" />
                      <span className="font-medium text-foreground">Browse the component catalog</span>
                      <ArrowRight className="ml-auto h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                    </span>
                  </SelectTile>
                </div>

                <div>
                  <SectionHeader>Docs</SectionHeader>
                  <Card className="mt-3 divide-y divide-border p-0">
                    {[
                      ["CLAUDE.md", "Source-handling and fiction rules, branding, the component reuse contract."],
                      ["README.md", "What this repo is and how to run it."],
                      ["docs/SETUP.md", "Connect Supabase for the feedback tracker."],
                      ["docs/PROCESS.md", "The weekly sprint-plan / status-report loop after the demo."],
                    ].map(([file, note]) => (
                      <div key={file} className="flex items-start gap-3 p-4">
                        <BookOpen className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                        <div className="text-sm">
                          <div className="font-medium text-foreground">{file}</div>
                          <div className="text-muted-foreground">{note}</div>
                        </div>
                      </div>
                    ))}
                  </Card>
                </div>
              </section>
            </TabsContent>
          )}
        </Tabs>
      </div>
    </div>
  );
};

export default Home;
