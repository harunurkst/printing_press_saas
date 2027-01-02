import type { Metadata } from "next";
import { Suspense } from "react";

import FullPageLoader from "@/components/feedback/FullPageLoader";
import PermissionGuard from "@/features/rbac/components/PermissionGuard";
import WebsiteEditor from "@/features/website/components/WebsiteEditor";
import { initLocale, titleFrom } from "@/i18n/static";
import { PERMISSIONS } from "@/lib/rbac/permissions";

type Props = { params: Promise<{ locale: string }> };

export function generateMetadata({ params }: Props): Promise<Metadata> {
  return titleFrom(params, "dashboard.nav.items", "website");
}

export default async function WebsitePage({ params }: Props) {
  await initLocale(params);
  return (
    <Suspense fallback={<FullPageLoader />}>
      <PermissionGuard permission={PERMISSIONS.SETTINGS_MANAGE}>
        <WebsiteEditor />
      </PermissionGuard>
    </Suspense>
  );
}
