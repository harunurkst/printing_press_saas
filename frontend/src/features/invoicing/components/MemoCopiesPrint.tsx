"use client";

import { ArrowLeft, Download, ReceiptText } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";
import { useEffect } from "react";

import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import FullPageLoader from "@/components/feedback/FullPageLoader";
import LocaleSwitcher from "@/components/layout/LocaleSwitcher";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { isIsoDate, useDateFormat } from "@/lib/dates";
import { cn } from "@/lib/utils";

import { useMemoCopies } from "../hooks/queries";

import MemoSheet from "./MemoSheet";

const rangeParsers = { from: parseAsString.withDefault(""), to: parseAsString.withDefault("") };

/**
 * Every memo of a date range, one per page, to save on the computer as a single PDF through
 * the browser's print window (the same way one memo is saved).
 */
export default function MemoCopiesPrint() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.copies");
  const [{ from, to }] = useQueryStates(rangeParsers);
  const hasDates = isIsoDate(from) && isIsoDate(to);
  const query = useMemoCopies(from, to, hasDates);
  const fileName = hasDates ? t("fileName", { from, to }) : null;

  // Browsers name a saved PDF after the page title.
  useEffect(() => {
    if (fileName) document.title = fileName;
  }, [fileName]);

  const back = (
    <Button variant="ghost" asChild>
      <Link href="/dashboard/invoices">
        <ArrowLeft />
        {t("back")}
      </Link>
    </Button>
  );

  if (!hasDates) {
    return (
      <EmptyState
        icon={ReceiptText}
        title={t("noDates")}
        description={t("noDatesHint")}
        action={back}
      />
    );
  }
  if (query.isPending) return <FullPageLoader />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const memos = query.data;

  return (
    <div className="bg-muted/40 min-h-svh print:min-h-0 print:bg-background">
      <div className="mx-auto max-w-[148mm] space-y-2 p-4 print:hidden">
        <div className="flex items-center justify-between gap-2">
          {back}
          <div className="flex items-center gap-2">
            <LocaleSwitcher />
            <Button onClick={() => window.print()} disabled={memos.length === 0}>
              <Download />
              {t("save")}
            </Button>
          </div>
        </div>
        {memos.length > 0 && (
          <p className="text-muted-foreground text-sm">
            {t("summary", { count: memos.length, from: formatDate(from), to: formatDate(to) })}{" "}
            {t("hint")}
          </p>
        )}
      </div>

      {memos.length === 0 && (
        <EmptyState icon={ReceiptText} title={t("empty")} description={t("emptyHint")} />
      )}
      {memos.map((inv, i) => (
        <MemoSheet
          key={inv.id}
          inv={inv}
          className={cn("mb-4 print:mb-0", i > 0 && "print:break-before-page")}
        />
      ))}
    </div>
  );
}
