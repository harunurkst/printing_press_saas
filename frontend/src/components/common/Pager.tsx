"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";

const PAGE_SIZE = 50; // the API's PAGE_SIZE

export default function Pager({
  page,
  count,
  onPageChange,
}: {
  page: number;
  count: number;
  onPageChange: (page: number) => void;
}) {
  const t = useTranslations("common.pager");
  const pages = Math.max(1, Math.ceil(count / PAGE_SIZE));
  if (pages <= 1) return null;

  return (
    <div className="flex items-center justify-end gap-2 border-t px-4 py-3 text-sm">
      <span className="text-muted-foreground mr-2">{t("status", { page, pages, count })}</span>
      <Button
        variant="outline"
        size="sm"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        aria-label={t("previous")}
      >
        <ChevronLeft />
      </Button>
      <Button
        variant="outline"
        size="sm"
        disabled={page >= pages}
        onClick={() => onPageChange(page + 1)}
        aria-label={t("next")}
      >
        <ChevronRight />
      </Button>
    </div>
  );
}
