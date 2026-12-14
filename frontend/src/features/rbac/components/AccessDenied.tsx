import { ShieldAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import EmptyState from "@/components/feedback/EmptyState";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function AccessDenied() {
  const t = useTranslations("dashboard.forbidden");

  return (
    <EmptyState
      icon={ShieldAlert}
      title={t("title")}
      description={t("description")}
      action={
        <Button variant="outline" asChild>
          <Link href="/dashboard">{t("back")}</Link>
        </Button>
      }
    />
  );
}
