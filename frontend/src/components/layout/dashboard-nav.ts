import {
  ArrowDownCircle,
  ArrowUpCircle,
  BarChart3,
  FilePlus2,
  Globe,
  History,
  LayoutDashboard,
  Package,
  ReceiptText,
  Settings,
  Truck,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

import { PERMISSIONS, type Permission } from "@/lib/rbac/permissions";

export type DashboardNavItem = {
  /** Translation key under `dashboard.nav.items` */
  key: string;
  href: string;
  icon: LucideIcon;
  /** Hidden from the sidebar unless the user has this permission. Omit = every user. */
  permission?: Permission;
};

export type DashboardNavGroup = {
  /** Translation key under `dashboard.nav.groups` */
  key: string;
  items: readonly DashboardNavItem[];
};

// Each item needs a matching `dashboard.nav.items.<key>` entry in messages/en.json.
export const DASHBOARD_NAV: readonly DashboardNavGroup[] = [
  {
    key: "overview",
    items: [
      { key: "dashboard", href: "/dashboard", icon: LayoutDashboard },
      {
        key: "activity",
        href: "/dashboard/activity",
        icon: History,
        permission: PERMISSIONS.ACTIVITY_VIEW,
      },
    ],
  },
  {
    key: "sales",
    items: [
      {
        key: "newInvoice",
        href: "/dashboard/invoices/new",
        icon: FilePlus2,
        permission: PERMISSIONS.INVOICE_CREATE,
      },
      {
        key: "invoices",
        href: "/dashboard/invoices",
        icon: ReceiptText,
        permission: PERMISSIONS.INVOICE_VIEW,
      },
      {
        key: "customers",
        href: "/dashboard/customers",
        icon: Users,
        permission: PERMISSIONS.CUSTOMER_VIEW,
      },
      {
        key: "deliveries",
        href: "/dashboard/deliveries",
        icon: Truck,
        permission: PERMISSIONS.INVOICE_REMINDERS,
      },
    ],
  },
  {
    key: "accounts",
    items: [
      {
        key: "expenses",
        href: "/dashboard/expenses",
        icon: ArrowUpCircle,
        permission: PERMISSIONS.FINANCE_VIEW,
      },
      {
        key: "incomes",
        href: "/dashboard/incomes",
        icon: ArrowDownCircle,
        permission: PERMISSIONS.FINANCE_VIEW,
      },
      {
        key: "reports",
        href: "/dashboard/reports",
        icon: BarChart3,
        permission: PERMISSIONS.REPORTS_VIEW,
      },
    ],
  },
  {
    key: "store",
    items: [
      {
        key: "stock",
        href: "/dashboard/stock",
        icon: Package,
        permission: PERMISSIONS.STOCK_VIEW,
      },
    ],
  },
  {
    key: "admin",
    items: [
      {
        key: "settings",
        href: "/dashboard/settings",
        icon: Settings,
        permission: PERMISSIONS.SETTINGS_MANAGE,
      },
      {
        key: "website",
        href: "/dashboard/website",
        icon: Globe,
        permission: PERMISSIONS.SETTINGS_MANAGE,
      },
      {
        key: "users",
        href: "/dashboard/users",
        icon: UserCog,
        permission: PERMISSIONS.USERS_MANAGE,
      },
    ],
  },
];

/**
 * Groups not shown to clients yet: no sidebar group and no dashboard button, though their pages
 * still open by URL. Nothing is hidden now; add a group's key (e.g. "store") to hide it.
 */
const HIDDEN_GROUPS: readonly string[] = [];

/** Whether a link leads to a hidden feature. */
export function isHidden(href: string): boolean {
  return DASHBOARD_NAV.some(
    (group) => HIDDEN_GROUPS.includes(group.key) && group.items.some((item) => item.href === href),
  );
}

/** The nav for a user: hidden groups and items they can't use are dropped, then emptied groups. */
export function getNavFor(granted: ReadonlySet<Permission>): DashboardNavGroup[] {
  return DASHBOARD_NAV.filter((group) => !HIDDEN_GROUPS.includes(group.key))
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => !item.permission || granted.has(item.permission)),
    }))
    .filter((group) => group.items.length > 0);
}

const DASHBOARD_NAV_ITEMS = DASHBOARD_NAV.flatMap((group) => group.items);

/** The nav item whose href is the longest prefix of `pathname` (locale already stripped). */
export function getActiveNavItem(pathname: string): DashboardNavItem | undefined {
  const path = pathname.replace(/\/$/, "") || "/";
  return DASHBOARD_NAV_ITEMS.filter(
    ({ href }) => path === href || path.startsWith(`${href}/`),
  ).sort((a, b) => b.href.length - a.href.length)[0];
}
