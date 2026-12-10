import { useNavigate } from "react-router-dom";
import { Boxes, CheckCircle2, Clock, DollarSign } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { SectionHeader } from "@/components/SectionHeader";
import { StatCard } from "@/components/StatCard";
import { StatusBadge } from "@/components/StatusBadge";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { Button } from "@/components/ui/button";
import { usePortal } from "./PortalLayout";
import { STATUS_META, type Item } from "./data";

const currency = (n: number) => `$${n.toLocaleString()}`;

const Overview = () => {
  const { items } = usePortal();
  const navigate = useNavigate();

  const active = items.filter((i) => i.status === "active").length;
  const inReview = items.filter((i) => i.status === "review").length;
  const total = items.reduce((sum, i) => sum + i.amount, 0);

  const recent = [...items].sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 5);

  const columns: DataColumn<Item>[] = [
    { key: "name", header: "Item", cell: (r) => <span className="font-medium text-foreground">{r.name}</span> },
    { key: "owner", header: "Owner", cell: (r) => r.owner, hideBelow: "md" },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge tone={STATUS_META[r.status].tone} label={STATUS_META[r.status].label} />,
    },
    {
      key: "amount",
      header: "Amount",
      align: "right",
      cell: (r) => <span className="tabular-nums">{currency(r.amount)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title="Overview"
        subtitle="A snapshot of everything in the workspace."
        actions={<Button onClick={() => navigate("/app/items")}>View all items</Button>}
      />

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total items" value={items.length} icon={<Boxes className="h-4 w-4" />} delay={0} />
        <StatCard label="Active" value={active} icon={<CheckCircle2 className="h-4 w-4" />} delay={80} />
        <StatCard label="In review" value={inReview} icon={<Clock className="h-4 w-4" />} delay={160} />
        <StatCard label="Total value" value={currency(total)} icon={<DollarSign className="h-4 w-4" />} delay={240} />
      </section>

      <section className="mt-10">
        <SectionHeader>Recently updated</SectionHeader>
        <div className="mt-3">
          <DataTable
            columns={columns}
            rows={recent}
            getRowKey={(r) => r.id}
            ariaLabel="Recently updated items"
            minWidth="min-w-[560px]"
            onRowClick={(r) => navigate(`/app/items/${r.id}`)}
          />
        </div>
      </section>
    </>
  );
};

export default Overview;
