import type { Metadata } from "next";
import { Suspense } from "react";

import FullPageLoader from "@/components/feedback/FullPageLoader";
import InvoiceEditView from "@/features/invoicing/components/InvoiceEditView";
import PermissionGuard from "@/features/rbac/components/PermissionGuard";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { initLocale, titleFrom } from "@/i18n/static";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return titleFrom(params, "dashboard.nav.items", "invoices");
}

export default async function InvoicesEditPage({ params }: Props) {
  await initLocale(params);
  // Client screen; Suspense because it reads the URL query (?id=, filters) in a static export.
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PermissionGuard permission={PERMISSIONS.INVOICE_EDIT}>
        <InvoiceEditView />
      </PermissionGuard>
    </Suspense>
  );
}
