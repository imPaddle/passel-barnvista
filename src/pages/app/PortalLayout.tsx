import { useState } from "react";
import { Outlet, useOutletContext } from "react-router-dom";
import { LayoutDashboard, Boxes, Settings as SettingsIcon } from "lucide-react";
import { PortalShell, type PortalNavItem } from "@/components/layout/PortalShell";
import { useAuth } from "@/lib/auth";
import { ITEMS, type Item } from "./data";

const NAV: PortalNavItem[] = [
  { name: "Overview", href: "/app", icon: LayoutDashboard, end: true },
  { name: "Items", href: "/app/items", icon: Boxes },
  { name: "Settings", href: "/app/settings", icon: SettingsIcon },
];

export interface PortalContext {
  items: Item[];
  updateItem: (id: string, patch: Partial<Item>) => void;
}

/** Typed access to the portal's shared demo state from any child route. */
export const usePortal = () => useOutletContext<PortalContext>();

const IdentityBlock = ({ name, role }: { name: string; role: string }) => {
  const initials = name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">
        {initials}
      </div>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-foreground">{name}</div>
        <div className="truncate text-xs text-muted-foreground">{role}</div>
      </div>
    </div>
  );
};

/**
 * The example portal shell: a sidebar-nav layout wrapping the Overview, Items,
 * and Settings pages. This is a starting point — rename the nav, add your
 * screens, and replace the demo data in `data.ts`.
 */
const PortalLayout = () => {
  const { user } = useAuth();
  const [items, setItems] = useState<Item[]>(ITEMS);

  const updateItem: PortalContext["updateItem"] = (id, patch) =>
    setItems((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const displayName = user?.email ?? "Demo user";
  const role = user ? "Signed in" : "Demo mode";

  return (
    <PortalShell
      navItems={NAV}
      identityBlock={<IdentityBlock name={displayName} role={role} />}
      mobileTitle="Portal"
      signOutHref="/"
    >
      <Outlet context={{ items, updateItem } satisfies PortalContext} />
    </PortalShell>
  );
};

export default PortalLayout;
