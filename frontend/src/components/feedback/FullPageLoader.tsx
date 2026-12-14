import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";

export default function FullPageLoader() {
  const t = useTranslations("common");
  return (
    <div className="flex min-h-svh items-center justify-center" role="status" aria-live="polite">
      <Loader2 className="text-muted-foreground size-6 animate-spin" />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
