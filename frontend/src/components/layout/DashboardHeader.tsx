"use client";

import { useTranslations } from "next-intl";

import { Separator } from "@/components/ui/separator";
import { SidebarTrigger } from "@/components/ui/sidebar";
import HeaderMemoSearch from "@/features/invoicing/components/HeaderMemoSearch";
import Can from "@/features/rbac/components/Can";
import { usePathname } from "@/i18n/navigation";
import { PERMISSIONS } from "@/lib/rbac/permissions";

import { getActiveNavItem } from "./dashboard-nav";
import LocaleSwitcher from "./LocaleSwitcher";

export default function DashboardHeader() {
  const t = useTranslations("dashboard");
  const pathname = usePathname();
  const active = getActiveNavItem(pathname);

  return (
    <header className="bg-background/90 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b px-4 backdrop-blur">
      <SidebarTrigger aria-label={t("header.toggleSidebar")} />
      <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
      <h1 className="text-sm font-medium">{active ? t(`nav.items.${active.key}`) : ""}</h1>
      <div className="ml-auto flex items-center gap-2">
        <Can permission={PERMISSIONS.INVOICE_VIEW}>
          <HeaderMemoSearch />
        </Can>
        <LocaleSwitcher />
      </div>
    </header>
  );
}
