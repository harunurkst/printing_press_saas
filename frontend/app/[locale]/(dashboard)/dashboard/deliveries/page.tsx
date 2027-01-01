import type { Metadata } from "next";
import { Suspense } from "react";

import FullPageLoader from "@/components/feedback/FullPageLoader";
import DeliveryList from "@/features/invoicing/components/DeliveryList";
import PermissionGuard from "@/features/rbac/components/PermissionGuard";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { initLocale, titleFrom } from "@/i18n/static";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return titleFrom(params, "dashboard.nav.items", "deliveries");
}

export default async function DeliveriesPage({ params }: Props) {
  await initLocale(params);
  // Client screen; Suspense because it reads the URL query (?id=, filters) in a static export.
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PermissionGuard permission={PERMISSIONS.INVOICE_REMINDERS}>
        <DeliveryList />
      </PermissionGuard>
    </Suspense>
  );
}
