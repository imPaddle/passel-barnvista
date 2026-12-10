import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { PageHeader } from "@/components/PageHeader";
import { SearchInput } from "@/components/SearchInput";
import { FilterPill } from "@/components/FilterPill";
import { StatusBadge } from "@/components/StatusBadge";
import { DataTable, type DataColumn } from "@/components/DataTable";
import { useSort } from "@/components/SortHeader";
import { usePortal } from "./PortalLayout";
import { STATUS_META, STATUS_ORDER, type Item, type ItemStatus } from "./data";

type SortKey = "name" | "owner" | "status" | "amount" | "updated";

const currency = (n: number) => `$${n.toLocaleString()}`;

const Items = () => {
  const { items } = usePortal();
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [facets, setFacets] = useState<Set<ItemStatus>>(new Set());
  const { sortKey, sortDir, toggleSort } = useSort<SortKey>("updated", "desc");

  const toggleFacet = (status: ItemStatus) =>
    setFacets((prev) => {
      const next = new Set(prev);
      if (next.has(status)) next.delete(status);
      else next.add(status);
      return next;
    });

  const counts = useMemo(() => {
    const map = {} as Record<ItemStatus, number>;
    for (const s of STATUS_ORDER) map[s] = 0;
    for (const i of items) map[i.status] += 1;
    return map;
  }, [items]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = items.filter((i) => {
      const matchesQuery =
        !q || i.name.toLowerCase().includes(q) || i.owner.toLowerCase().includes(q);
      const matchesFacet = facets.size === 0 || facets.has(i.status);
      return matchesQuery && matchesFacet;
    });
    const dir = sortDir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => {
      switch (sortKey) {
        case "amount":
          return (a.amount - b.amount) * dir;
        case "updated":
          return a.updated.localeCompare(b.updated) * dir;
        case "owner":
          return a.owner.localeCompare(b.owner) * dir;
        case "status":
          return a.status.localeCompare(b.status) * dir;
        default:
          return a.name.localeCompare(b.name) * dir;
      }
    });
  }, [items, query, facets, sortKey, sortDir]);

  const columns: DataColumn<Item, SortKey>[] = [
    { key: "name", header: "Item", sortable: true, cell: (r) => <span className="font-medium text-foreground">{r.name}</span> },
    { key: "owner", header: "Owner", sortable: true, hideBelow: "sm", cell: (r) => r.owner },
    {
      key: "status",
      header: "Status",
      cell: (r) => <StatusBadge tone={STATUS_META[r.status].tone} label={STATUS_META[r.status].label} />,
    },
    { key: "amount", header: "Amount", align: "right", sortable: true, cell: (r) => <span className="tabular-nums">{currency(r.amount)}</span> },
    { key: "updated", header: "Updated", align: "right", sortable: true, hideBelow: "md", cell: (r) => <span className="tabular-nums text-muted-foreground">{r.updated}</span> },
  ];

  return (
    <>
      <PageHeader title="Items" subtitle="Everything in the workspace. Click a row to open it." />

      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:max-w-xs">
          <SearchInput value={query} onChange={setQuery} ariaLabel="Search items" placeholder="Search by name or owner" />
        </div>
        <div className="flex flex-wrap gap-2">
          {STATUS_ORDER.map((s) => (
            <FilterPill key={s} active={facets.has(s)} onClick={() => toggleFacet(s)} count={counts[s]}>
              {STATUS_META[s].label}
            </FilterPill>
          ))}
        </div>
      </div>

      <DataTable
        columns={columns}
        rows={rows}
        getRowKey={(r) => r.id}
        ariaLabel="Items"
        minWidth="min-w-[640px]"
        empty="No items match your filters."
        sort={{ sortKey, sortDir, onSort: toggleSort }}
        onRowClick={(r) => navigate(`/app/items/${r.id}`)}
      />
    </>
  );
};

export default Items;
