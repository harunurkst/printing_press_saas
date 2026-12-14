import { useTranslations } from "next-intl";

import { Skeleton } from "@/components/ui/skeleton";

export default function TableSkeleton({ rows = 6 }: { rows?: number }) {
  const t = useTranslations("common");
  return (
    <div className="space-y-2 p-4" role="status" aria-label={t("loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className="h-9 w-full" />
      ))}
    </div>
  );
}
