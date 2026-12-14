import type { Metadata } from "next";
import { Suspense } from "react";

import FullPageLoader from "@/components/feedback/FullPageLoader";
import InvoicePrint from "@/features/invoicing/components/InvoicePrint";
import PermissionGuard from "@/features/rbac/components/PermissionGuard";
import { initLocale, titleFrom } from "@/i18n/static";
import { PERMISSIONS } from "@/lib/rbac/permissions";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return titleFrom(params, "invoicing.print", "cashMemo");
}

export default async function PrintInvoicePage({ params }: Props) {
  await initLocale(params);
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PermissionGuard permission={PERMISSIONS.INVOICE_VIEW}>
        <InvoicePrint />
      </PermissionGuard>
    </Suspense>
  );
}
