import { useMemo, useState, type ReactNode } from "react";
import {
  Activity,
  Building2,
  CheckCircle2,
  Clock,
  Sparkles,
  Store,
  Truck,
} from "lucide-react";

import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { BackLink } from "@/components/BackLink";
import { StatusBadge } from "@/components/StatusBadge";
import { StatCard } from "@/components/StatCard";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { useSort } from "@/components/SortHeader";
import { RowLink } from "@/components/RowLink";
import { EntityLink } from "@/components/EntityLink";
import { SearchInput } from "@/components/SearchInput";
import { Field, ReadOnlyField } from "@/components/Field";
import { EditableCard, EditField } from "@/components/EditableCard";
import { DatePicker } from "@/components/DatePicker";
import { MultiSelectList, type MultiSelectOption } from "@/components/MultiSelectList";
import { AmountRangeFilter } from "@/components/AmountRangeFilter";
import { InfoTooltip } from "@/components/InfoTooltip";
import { SelectTile } from "@/components/SelectTile";
import { ViewTab } from "@/components/ViewTab";
import { FilterPill } from "@/components/FilterPill";
import { CollapsibleCard } from "@/components/CollapsibleCard";
import { EmptyState } from "@/components/EmptyState";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PanelDialogHeader } from "@/components/PanelDialogHeader";
import { MermaidBlock } from "@/components/MermaidBlock";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import type { StatusTone } from "@/lib/status";
import { cn } from "@/lib/utils";

/**
 * A live tour of every shared anchor in the shell (the catalog documented in
 * CLAUDE.md), each rendered with a short note and the path it imports from. This
 * is reference material for whoever builds on the starter — keep it, delete it,
 * or trim it once your prototype has its own pages. It is not the app's home;
 * that is `src/pages/Home.tsx`.
 */

/** One documented anchor: a heading, its import path, a note, and a live example. */
const Specimen = ({
  name,
  from,
  blurb,
  children,
}: {
  name: string;
  from: string;
  blurb: ReactNode;
  children: ReactNode;
}) => (
  <div>
    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
      <h3 className="text-sm font-semibold text-foreground">{name}</h3>
      <code className="rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
        {from}
      </code>
    </div>
    <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{blurb}</p>
    <div className="mt-4 rounded-lg border border-border bg-background p-6">{children}</div>
  </div>
);

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="mt-14 first:mt-10">
    <SectionHeader className="mb-6">{title}</SectionHeader>
    <div className="space-y-12">{children}</div>
  </section>
);

const ALL_TONES: { tone: StatusTone; label: string }[] = [
  { tone: "brand", label: "Brand" },
  { tone: "info", label: "Info" },
  { tone: "success", label: "Success" },
  { tone: "warning", label: "Warning" },
  { tone: "destructive", label: "Destructive" },
  { tone: "muted", label: "Muted" },
  { tone: "ai", label: "AI" },
];

type SampleRow = {
  id: string;
  item: string;
  owner: string;
  amount: number;
  status: { label: string; tone: StatusTone };
};

const SAMPLE_ROWS: SampleRow[] = [
  { id: "1", item: "Onboarding flow", owner: "Avery", amount: 1240, status: { label: "In review", tone: "info" } },
  { id: "2", item: "Billing screen", owner: "Jordan", amount: 860, status: { label: "Approved", tone: "success" } },
  { id: "3", item: "Settings panel", owner: "Rowan", amount: 430, status: { label: "Needs work", tone: "warning" } },
  { id: "4", item: "Export report", owner: "Sam", amount: 2075, status: { label: "Blocked", tone: "destructive" } },
];

const MULTI_OPTIONS: MultiSelectOption[] = [
  { id: "north", label: "North region", description: "4 territories", icon: <Building2 className="h-4 w-4" /> },
  { id: "south", label: "South region", description: "6 territories", icon: <Building2 className="h-4 w-4" /> },
  { id: "east", label: "East region", description: "3 territories", icon: <Building2 className="h-4 w-4" /> },
  { id: "west", label: "West region", description: "5 territories", icon: <Building2 className="h-4 w-4" /> },
];

const DIAGRAM = `flowchart LR
  A[Clone starter] --> B[Add routes + pages]
  B --> C[Show users]
  C --> D[Collect feedback]
  D --> B`;

type Contact = { name: string; email: string; phone: string };
type SortKey = "item" | "owner" | "amount" | "status";

const Catalog = () => {
  // Live state for the interactive specimens.
  const [query, setQuery] = useState("");
  const { sortKey, sortDir, toggleSort } = useSort<SortKey>("item", "asc");
  const [date, setDate] = useState("");
  const [regions, setRegions] = useState<string[]>(["north"]);
  const [minAmt, setMinAmt] = useState("");
  const [maxAmt, setMaxAmt] = useState("");
  const [view, setView] = useState<"active" | "all">("active");
  const [facets, setFacets] = useState<Set<string>>(new Set(["credit"]));
  const [tile, setTile] = useState<"retailer" | "buyer">("retailer");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [contact, setContact] = useState<Contact>({
    name: "Avery Chen",
    email: "avery@example.com",
    phone: "(555) 010-2244",
  });

  const toggleFacet = (id: string) =>
    setFacets((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const columns: DataColumn<SampleRow, SortKey>[] = [
    {
      key: "item",
      header: "Item",
      sortable: true,
      cell: (r) => <span className="font-medium text-foreground">{r.item}</span>,
    },
    { key: "owner", header: "Owner", cell: (r) => r.owner, hideBelow: "sm" },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      sortable: true,
      cell: (r) => <span className="tabular-nums">${r.amount.toLocaleString()}</span>,
    },
    {
      key: "status",
      header: "Status",
      align: "right",
      cell: (r) => <StatusBadge tone={r.status.tone} label={r.status.label} />,
    },
  ];

  const rows = useMemo(() => {
    const filtered = SAMPLE_ROWS.filter(
      (r) =>
        r.item.toLowerCase().includes(query.toLowerCase()) ||
        r.owner.toLowerCase().includes(query.toLowerCase()),
    );
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) =>
      sortKey === "amount"
        ? (a.amount - b.amount) * dir
        : a.item.localeCompare(b.item) * dir,
    );
  }, [query, sortKey, sortDir]);

  return (
    <div className="min-h-screen bg-background pt-12">
      <div className="mx-auto max-w-5xl px-4 py-8 md:px-8 md:py-10">
        <BackLink to="/">Back to home</BackLink>
        <PageHeader
          eyebrow="Reference"
          title="Component catalog"
          subtitle="Every shared anchor in the shell, rendered live with the path it imports from. Reach for one of these before hand-rolling UI — the reuse contract and tokens are in CLAUDE.md."
        />

        <Group title="Page structure">
          <Specimen
            name="PageHeader"
            from="@/components/PageHeader"
            blurb="Every page's title block: optional eyebrow, a title, a subtitle, and a right-side actions slot."
          >
            <PageHeader
              eyebrow="Example"
              title="A page title"
              subtitle="With a supporting subtitle underneath."
              actions={<Button size="sm">Primary action</Button>}
              className="mb-0"
            />
          </Specimen>

          <Specimen
            name="SectionHeader"
            from="@/components/SectionHeader"
            blurb="The small uppercase eyebrow label that sits above a group of fields or a sub-section."
          >
            <SectionHeader className="mb-0">Contact details</SectionHeader>
          </Specimen>

          <Specimen
            name="BackLink"
            from="@/components/BackLink"
            blurb="The muted, arrow-led back affordance. Pass `to` for a route or `onClick` for history-back."
          >
            <BackLink to="/" className="mb-0">
              Back to home
            </BackLink>
          </Specimen>
        </Group>

        <Group title="Status & metrics">
          <Specimen
            name="StatusBadge"
            from="@/components/StatusBadge"
            blurb="Every tinted status pill. The tone comes from the shared StatusTone union in @/lib/status."
          >
            <div className="flex flex-wrap gap-2">
              {ALL_TONES.map((t) => (
                <StatusBadge key={t.tone} tone={t.tone} label={t.label} />
              ))}
            </div>
          </Specimen>

          <Specimen
            name="StatCard"
            from="@/components/StatCard"
            blurb="The dashboard KPI tile: uppercase label, optional leading icon, a large tabular figure, optional helper. Pass an increasing `delay` across a row to cascade them in."
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatCard label="Open issues" value="12" icon={<Activity className="h-4 w-4" />} helper="Across all personas" delay={0} />
              <StatCard label="Resolved" value="48" icon={<CheckCircle2 className="h-4 w-4" />} helper="This cycle" delay={80} />
              <StatCard label="In review" value="5" icon={<Clock className="h-4 w-4" />} helper="Awaiting decision" delay={160} />
            </div>
          </Specimen>
        </Group>

        <Group title="Tables & lists">
          <Specimen
            name="DataTable + SortHeader / useSort"
            from="@/components/DataTable"
            blurb="Data tables from a column config, with sortable headers (the search filters, the Item and Amount columns sort). Don't hand-roll a <table>."
          >
            <div className="mb-4 max-w-xs">
              <SearchInput
                value={query}
                onChange={setQuery}
                ariaLabel="Search sample rows"
                placeholder="Search by item or owner"
              />
            </div>
            <DataTable
              columns={columns}
              rows={rows}
              getRowKey={(r) => r.id}
              ariaLabel="Sample data"
              minWidth="min-w-[520px]"
              empty="No rows match your search."
              sort={{ sortKey, sortDir, onSort: toggleSort }}
            />
          </Specimen>

          <Specimen
            name="RowLink + RowChevron"
            from="@/components/RowLink"
            blurb="The one clickable-row treatment: a whole-row link with the standard hover highlight, focus ring, and trailing chevron. Pass right-aligned content as `trailing`."
          >
            <div className="divide-y divide-border">
              {SAMPLE_ROWS.slice(0, 3).map((r) => (
                <RowLink key={r.id} to="/catalog" trailing={<StatusBadge tone={r.status.tone} label={r.status.label} />}>
                  <div className="font-medium text-foreground">{r.item}</div>
                  <div className="text-sm text-muted-foreground">Owner: {r.owner}</div>
                </RowLink>
              ))}
            </div>
          </Specimen>

          <Specimen
            name="EntityLink"
            from="@/components/EntityLink"
            blurb="The one inline cross-reference: a subtle inline link for when an object's subtext names another navigable object. Renders plain text when `to` is absent."
          >
            <p className="text-sm text-foreground">
              Onboarding flow, owned by{" "}
              <EntityLink to="/catalog">Avery Chen</EntityLink>, is in review.
            </p>
          </Specimen>
        </Group>

        <Group title="Forms & inputs">
          <Specimen
            name="Field + InfoTooltip"
            from="@/components/Field"
            blurb="The form-field grouping: label over a control slot, with optional help, error, and a wide (two-column) variant. Drop an InfoTooltip beside the label for inline help."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Full name" htmlFor="cat-name" help="As it should appear on the record.">
                <Input id="cat-name" placeholder="Jane Doe" />
              </Field>
              <Field
                label={
                  <span className="inline-flex items-center gap-1.5">
                    Tax ID <InfoTooltip text="Nine digits, no dashes. Stored encrypted in the real product." />
                  </span>
                }
                htmlFor="cat-tax"
                error="This field is required."
              >
                <Input id="cat-tax" placeholder="000000000" />
              </Field>
            </div>
          </Specimen>

          <Specimen
            name="ReadOnlyField"
            from="@/components/Field"
            blurb="The read-only display twin of Field, for summaries. Supports numeric (tabular), emphasis, mono, and an optional leading icon."
          >
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <ReadOnlyField label="Owner" value="Avery Chen" />
              <ReadOnlyField label="Amount" value="$1,240" numeric />
              <ReadOnlyField label="Reference" value="BV-001" mono />
              <ReadOnlyField label="Total" value="$48,900" emphasis numeric />
            </div>
          </Specimen>

          <Specimen
            name="EditableCard + EditField"
            from="@/components/EditableCard"
            blurb="A card whose fields switch between a read-only summary and an explicit edit mode. The draft commits on Save (not per keystroke); Cancel discards."
          >
            <EditableCard<Contact>
              title="Contact"
              hint="Switches to an edit form with Save / Cancel."
              value={contact}
              onSave={setContact}
              summary={(c) => (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <ReadOnlyField label="Name" value={c.name} />
                  <ReadOnlyField label="Email" value={c.email} />
                  <ReadOnlyField label="Phone" value={c.phone} numeric />
                </div>
              )}
            >
              {(draft, set) => (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <EditField label="Name" value={draft.name} onChange={(name) => set({ name })} />
                  <EditField label="Email" value={draft.email} onChange={(email) => set({ email })} />
                  <EditField label="Phone" value={draft.phone} onChange={(phone) => set({ phone })} />
                </div>
              )}
            </EditableCard>
          </Specimen>

          <Specimen
            name="DatePicker"
            from="@/components/DatePicker"
            blurb="The free-date / date-of-birth picker (Popover + Calendar with month & year dropdowns). Value is an ISO yyyy-MM-dd string."
          >
            <div className="max-w-xs">
              <DatePicker value={date} onChange={setDate} placeholder="Select a date" />
            </div>
          </Specimen>

          <Specimen
            name="MultiSelectList"
            from="@/components/MultiSelectList"
            blurb="A bordered, scrollable checkbox list for picking several options at once. Controlled via `selected` + `onChange`, with optional search and select-all / clear-all."
          >
            <div className="max-w-md">
              <MultiSelectList
                options={MULTI_OPTIONS}
                selected={regions}
                onChange={setRegions}
                itemNoun="region"
                searchable
                searchPlaceholder="Search regions…"
              />
            </div>
          </Specimen>

          <Specimen
            name="AmountRangeFilter"
            from="@/components/AmountRangeFilter"
            blurb="The min/max currency range inputs, for bounding a list by amount. Values are held as strings ('' means unbounded)."
          >
            <AmountRangeFilter min={minAmt} max={maxAmt} onMin={setMinAmt} onMax={setMaxAmt} />
          </Specimen>
        </Group>

        <Group title="Selection & filters">
          <Specimen
            name="SelectTile"
            from="@/components/SelectTile"
            blurb="The interactive bordered-tile button behind every selectable / actionable card (hover-lift, focus ring, active:scale). Pass `active` for a chosen toggle tile."
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <SelectTile active={tile === "retailer"} onClick={() => setTile("retailer")} className="flex items-start gap-3">
                <Store className="mt-0.5 h-5 w-5 text-brand" />
                <span>
                  <span className="block font-medium text-foreground">Retailer</span>
                  <span className="block text-sm text-muted-foreground">Sells to buyers in a territory.</span>
                </span>
              </SelectTile>
              <SelectTile active={tile === "buyer"} onClick={() => setTile("buyer")} className="flex items-start gap-3">
                <Truck className="mt-0.5 h-5 w-5 text-brand" />
                <span>
                  <span className="block font-medium text-foreground">Buyer</span>
                  <span className="block text-sm text-muted-foreground">Buys product and applies for terms.</span>
                </span>
              </SelectTile>
            </div>
          </Specimen>

          <Specimen
            name="ViewTab"
            from="@/components/ViewTab"
            blurb="The segmented switch above a queue (e.g. 'Action needed' / 'All'). The pressed state is brand-filled."
          >
            <div className="flex gap-1">
              <ViewTab active={view === "active"} onClick={() => setView("active")}>
                Action needed
              </ViewTab>
              <ViewTab active={view === "all"} onClick={() => setView("all")}>
                All
              </ViewTab>
            </div>
          </Specimen>

          <Specimen
            name="FilterPill"
            from="@/components/FilterPill"
            blurb="A rounded-full toggle chip for a single filter facet, with an optional trailing count. Distinct from ViewTab (the larger segmented switch)."
          >
            <div className="flex flex-wrap gap-2">
              {[
                { id: "credit", label: "Credit", count: 8 },
                { id: "cash", label: "Cash", count: 3 },
                { id: "pending", label: "Pending", count: 5 },
              ].map((f) => (
                <FilterPill key={f.id} active={facets.has(f.id)} onClick={() => toggleFacet(f.id)} count={f.count}>
                  {f.label}
                </FilterPill>
              ))}
            </div>
          </Specimen>
        </Group>

        <Group title="Containers & overlays">
          <Specimen
            name="CollapsibleCard"
            from="@/components/CollapsibleCard"
            blurb="A Card whose body collapses behind a clickable header. Uncontrolled via `defaultOpen`, or controlled via `open` / `onOpenChange` to drive a whole set from one place."
          >
            <CollapsibleCard title="Advanced options" description="Collapsed sections keep a long form scannable." defaultOpen>
              <p className="text-sm text-muted-foreground">
                The body animates open and closed and honors reduced-motion. Put any content here.
              </p>
            </CollapsibleCard>
          </Specimen>

          <Specimen
            name="EmptyState"
            from="@/components/EmptyState"
            blurb="The card empty-state: centered icon, optional title, a message, and an optional action. For an empty table, use DataTable's `empty` prop instead."
          >
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="Nothing here yet"
              message="Use this for empty lists and sections that aren't tables."
              action={<Button size="sm" variant="outline">Add the first one</Button>}
            />
          </Specimen>

          <Specimen
            name="ConfirmDialog"
            from="@/components/ConfirmDialog"
            blurb="Every confirm / decline / delete modal. Controlled via `open`; supports a `destructive` style, `confirmDisabled`, an optional body, and closeOnConfirm."
          >
            <Button variant="destructive" onClick={() => setConfirmOpen(true)}>
              Delete record…
            </Button>
            <ConfirmDialog
              open={confirmOpen}
              onOpenChange={setConfirmOpen}
              title="Delete this record?"
              description="This can't be undone in the real product. In the prototype it just closes."
              confirmLabel="Delete"
              destructive
              onConfirm={() => setConfirmOpen(false)}
            />
          </Specimen>

          <Specimen
            name="PanelDialogHeader"
            from="@/components/PanelDialogHeader"
            blurb="The bordered header band for p-0 'panel' dialogs, where the body scrolls or is full-bleed and the header supplies its own padding + divider."
          >
            <Button variant="outline" onClick={() => setPanelOpen(true)}>
              Open panel dialog…
            </Button>
            <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
              <DialogContent className="p-0">
                <PanelDialogHeader>
                  <DialogTitle>Panel dialog</DialogTitle>
                  <DialogDescription>The header is a bordered band; the body sits below it.</DialogDescription>
                </PanelDialogHeader>
                <div className="px-6 py-5 text-sm text-muted-foreground">
                  Use this shape for pickers and multi-section dialogs where the content needs its own
                  scroll area under a fixed header.
                </div>
              </DialogContent>
            </Dialog>
          </Specimen>
        </Group>

        <Group title="Diagrams">
          <Specimen
            name="MermaidBlock"
            from="@/components/MermaidBlock"
            blurb="Renders a Mermaid diagram from a raw source string — handy for architecture and flow docs inside the prototype."
          >
            <MermaidBlock source={DIAGRAM} />
          </Specimen>
        </Group>

        <Group title="Also in the shell">
          <div className="rounded-lg border border-border bg-background p-6">
            <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
              Structural pieces you compose once rather than drop into a gallery. See{" "}
              <span className="font-medium text-foreground">CLAUDE.md</span> for the full contract.
            </p>
            <ul className="grid grid-cols-1 gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
              {[
                ["GatedLayout", "The auth gate; mount app-wide context providers here around the outlet."],
                ["DemoBanner", "The fixed top chrome (home, nav, theme + palette, profile)."],
                ["FeedbackWidget / FeedbackRoutes", "The in-context issue tracker (the shell's crown jewel)."],
                ["PortalShell", "A responsive portal layout with a collapsible sidebar / mobile drawer."],
                ["FullScreenPage", "Wrapper for a standalone, non-shell full-screen page (auth, apply flows)."],
                ["PaletteToggle", "The light/dark + theme control (in the top bar)."],
                ["AppLogo", "The brand slot — the BarnVista wordmark (light/dark files) or the Passel Farms mark via the mark prop."],
                ["ScrollToTop", "Resets scroll on route change; mounted once in App."],
              ].map(([name, note]) => (
                <li key={name} className={cn("flex flex-col")}>
                  <code className="text-xs font-medium text-foreground">{name}</code>
                  <span className="text-muted-foreground">{note}</span>
                </li>
              ))}
            </ul>
          </div>
        </Group>
      </div>
    </div>
  );
};

export default Catalog;
