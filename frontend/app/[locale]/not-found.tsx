import { FileQuestion } from "lucide-react";
import { useTranslations } from "next-intl";

import EmptyState from "@/components/feedback/EmptyState";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function NotFound() {
  const t = useTranslations("common.notFound");
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <EmptyState
        icon={FileQuestion}
        title={t("title")}
        description={t("description")}
        action={
          <Button variant="outline" asChild>
            <Link href="/dashboard">{t("back")}</Link>
          </Button>
        }
      />
    </main>
  );
}
