"use client";

import { FileQuestion } from "lucide-react";
import { useTranslations } from "next-intl";

import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";

import { useInvoice } from "../hooks/queries";
import { useIdParam } from "../hooks/useIdParam";

import InvoiceForm from "./InvoiceForm";

export default function InvoiceEditView() {
  const t = useTranslations("invoicing");
  const id = useIdParam();
  const query = useInvoice(id);

  if (id === null || query.error?.statusCode === 404) {
    return <EmptyState icon={FileQuestion} title={t("detail.notFound")} />;
  }
  if (query.isPending) return <TableSkeleton />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.status !== "active") {
    return <EmptyState icon={FileQuestion} title={t("form.cannotEditCancelled")} />;
  }

  return (
    <>
      <PageHeader title={t("form.editTitle", { memo: query.data.memo_no })} />
      {/* key: reset the form if another memo is opened */}
      <InvoiceForm key={query.data.id} invoice={query.data} />
    </>
  );
}
