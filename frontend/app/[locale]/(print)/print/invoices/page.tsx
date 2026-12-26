import type { Metadata } from "next";
import { Suspense } from "react";

import FullPageLoader from "@/components/feedback/FullPageLoader";
import MemoCopiesPrint from "@/features/invoicing/components/MemoCopiesPrint";
import PermissionGuard from "@/features/rbac/components/PermissionGuard";
import { initLocale, titleFrom } from "@/i18n/static";
import { PERMISSIONS } from "@/lib/rbac/permissions";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return titleFrom(params, "invoicing.copies", "title");
}

export default async function PrintMemoCopiesPage({ params }: Props) {
  await initLocale(params);
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PermissionGuard permission={PERMISSIONS.DATA_EXPORT}>
        <MemoCopiesPrint />
      </PermissionGuard>
    </Suspense>
  );
}
