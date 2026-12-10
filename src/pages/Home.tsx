import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BookOpen,
  Boxes,
  CircleDashed,
  LayoutDashboard,
  LayoutGrid,
  MessageSquare,
  PlugZap,
  Settings as SettingsIcon,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { ReadOnlyField } from "@/components/Field";
import { SelectTile } from "@/components/SelectTile";
import { StatusBadge } from "@/components/StatusBadge";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { isSupabaseConfigured } from "@/lib/supabase";
import { authEnabled } from "@/lib/auth";
import type { StatusTone } from "@/lib/status";

const env = import.meta.env;
const appName = (env.VITE_APP_NAME as string | undefined) ?? "Prototype";
const feedbackSlug = (env.VITE_FEEDBACK_PROJECT_SLUG as string | undefined) ?? "prototype";
const logoSrc = env.VITE_APP_LOGO_SRC as string | undefined;

const mode: "demo" | "connected" | "auth" = !isSupabaseConfigured
  ? "demo"
  : authEnabled
    ? "auth"
    : "connected";

const STATUS: Record<typeof mode, { tone: StatusTone; title: string; body: string }> = {
  demo: {
    tone: "info",
    title: "Running in demo mode",
    body: "No Supabase configured, so auth and the feedback tracker are off. Everything else works. See docs/SETUP.md to connect a backend.",
  },
  connected: {
    tone: "success",
    title: "Supabase connected",
    body: "The backend and feedback tracker are live. Auth is optional and currently off — set VITE_REQUIRE_AUTH=true to require sign-in.",
  },
  auth: {
    tone: "success",
    title: "Connected and gated",
    body: "Supabase is live and sign-in is required. You're viewing this because you're signed in.",
  },
};

/**
 * The starter's landing page. Two tabs: a Welcome tour of what ships, and a
 * Prototype placeholder that launches the example portal. Replace it with your
 * prototype's real home once you begin — routes live in `src/App.tsx`.
 */
const Home = () => {
  const navigate = useNavigate();
  const status = STATUS[mode];

  const startTiles = [
    {
      to: "/catalog",
      icon: LayoutGrid,
      title: "Browse the component catalog",
      body: "A live tour of every shared anchor, with the path each imports from.",
    },
    {
      to: "/feedback",
      icon: MessageSquare,
      title: isSupabaseConfigured ? "Open the feedback tracker" : "Preview the feedback tracker",
      body: isSupabaseConfigured
        ? "File and browse issues from inside the app; route and context captured for you."
        : "A static tour of the in-context issue tracker. Connect Supabase to make it live.",
    },
  ];

  return (
    <div className="min-h-screen bg-background pt-12">
      <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-10">
        <PageHeader
          eyebrow="Prototype starter"
          title={
            <span className="inline-flex items-center gap-2 text-balance">
              <Sparkles className="h-6 w-6 text-brand" />
              {appName}
            </span>
          }
          subtitle="A ready-to-build shell with an optional backend, a component catalog, and in-context feedback. Start on the Welcome tab, then launch the example portal."
        />

        <Tabs defaultValue="welcome" className="mt-6">
          <TabsList>
            <TabsTrigger value="welcome">Welcome</TabsTrigger>
            <TabsTrigger value="prototype">Prototype</TabsTrigger>
          </TabsList>

          {/* ---- Welcome ---- */}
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

            <section className="mt-8">
              <SectionHeader>Start here</SectionHeader>
              <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                {startTiles.map(({ to, icon: Icon, title, body }) => (
                  <SelectTile key={to} onClick={() => navigate(to)} className="h-full">
                    <span className="flex items-start gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand">
                        <Icon className="h-5 w-5" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 font-medium text-foreground">
                          {title}
                          <ArrowRight className="h-4 w-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none" />
                        </span>
                        <span className="mt-0.5 block text-sm text-muted-foreground">{body}</span>
                      </span>
                    </span>
                  </SelectTile>
                ))}
              </div>
            </section>

            <section className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              <div>
                <SectionHeader>Current configuration</SectionHeader>
                <Card className="mt-3 p-5">
                  <div className="grid grid-cols-2 gap-4">
                    <ReadOnlyField label="App name" value={appName} />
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
                    <ReadOnlyField
                      label="Logo"
                      value={
                        logoSrc ? (
                          <span className="font-mono text-sm">{logoSrc}</span>
                        ) : (
                          <StatusBadge tone="muted" label="Text wordmark" />
                        )
                      }
                    />
                  </div>
                  <p className="mt-4 text-xs text-muted-foreground">
                    Set via <code className="text-foreground">VITE_*</code> vars in{" "}
                    <code className="text-foreground">.env</code>. See{" "}
                    <code className="text-foreground">.env.example</code> for all options.
                  </p>
                </Card>
              </div>

              <div>
                <SectionHeader>Docs</SectionHeader>
                <Card className="mt-3 divide-y divide-border p-0">
                  {[
                    ["README.md", "What the starter is and how it's laid out."],
                    ["docs/SETUP.md", "Connect Supabase for auth and the feedback tracker."],
                    ["CLAUDE.md", "The component reuse contract, tokens, and quality bar."],
                    ["docs/PROCESS.md", "The weekly sprint-plan / status-report delivery loop."],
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

          {/* ---- Prototype ---- */}
          <TabsContent value="prototype" className="mt-6">
            <Card className="p-8 text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <CircleDashed className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-xl font-medium tracking-tight text-foreground text-balance">
                Your prototype launches here
              </h2>
              <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
                This is a placeholder for your prototype's entry point. The starter ships an example
                portal — a sidebar layout with an overview, a searchable list, an item detail, and a
                settings form — as a starting point you can edit or replace.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Button size="lg" onClick={() => navigate("/app")}>
                  <LayoutDashboard className="mr-2 h-4 w-4" />
                  Launch the example portal
                </Button>
              </div>
              <div className="mx-auto mt-8 grid max-w-lg grid-cols-1 gap-3 text-left sm:grid-cols-3">
                {[
                  { icon: LayoutDashboard, label: "Overview", note: "KPI tiles + recent items" },
                  { icon: Boxes, label: "Items", note: "Search, filter, sort, detail" },
                  { icon: SettingsIcon, label: "Settings", note: "A form with save + toast" },
                ].map(({ icon: Icon, label, note }) => (
                  <div key={label} className="rounded-lg border border-border p-3">
                    <Icon className="h-4 w-4 text-brand" />
                    <div className="mt-2 text-sm font-medium text-foreground">{label}</div>
                    <div className="text-xs text-muted-foreground">{note}</div>
                  </div>
                ))}
              </div>
              <p className="mt-8 text-xs text-muted-foreground">
                Wire your own screens in <code className="text-foreground">src/App.tsx</code>; the example
                portal lives in <code className="text-foreground">src/pages/app/</code>.
              </p>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default Home;
