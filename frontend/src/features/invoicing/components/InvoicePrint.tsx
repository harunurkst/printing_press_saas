"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import LocaleSwitcher from "@/components/layout/LocaleSwitcher";
import ErrorState from "@/components/feedback/ErrorState";
import FullPageLoader from "@/components/feedback/FullPageLoader";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { invoiceHref } from "@/features/invoicing/links";

import { useInvoice } from "../hooks/queries";
import { useIdParam } from "../hooks/useIdParam";

import MemoSheet from "./MemoSheet";

/** One memo, ready to print. The print button opens the print dialog. */
export default function InvoicePrint() {
  const t = useTranslations("invoicing.print");
  const id = useIdParam();
  const query = useInvoice(id);
  const memo = query.data;
  const fileName = memo && t("fileName", { memo: memo.memo_no, name: memo.customer.name });

  // Browsers name a saved PDF after the page title.
  useEffect(() => {
    if (fileName) document.title = fileName;
  }, [fileName]);

  if (query.isPending) return <FullPageLoader />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const inv = query.data;

  return (
    <div className="bg-muted/40 min-h-svh print:min-h-0 print:bg-background">
      <div className="mx-auto flex max-w-[148mm] items-center justify-between gap-2 p-4 print:hidden">
        <Button variant="ghost" asChild>
          <Link href={invoiceHref(inv.id)}>
            <ArrowLeft />
            {t("back")}
          </Link>
        </Button>
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          <Button onClick={() => window.print()}>
            <Printer />
            {t("print")}
          </Button>
        </div>
      </div>

      <MemoSheet inv={inv} />
    </div>
  );
}
