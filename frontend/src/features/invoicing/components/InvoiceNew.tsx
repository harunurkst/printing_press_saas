"use client";

import { useTranslations } from "next-intl";
import { parseAsString, useQueryState } from "nuqs";

import PageHeader from "@/components/layout/PageHeader";
import { normalizeMobile } from "@/lib/mobile";

import InvoiceForm from "./InvoiceForm";

export default function InvoiceNew() {
  const t = useTranslations("invoicing.form");
  // ?mobile= comes from the memo search ("New memo for this number").
  const [mobile] = useQueryState("mobile", parseAsString);
  return (
    <>
      <PageHeader title={t("newTitle")} description={t("newDescription")} />
      <InvoiceForm initialMobile={normalizeMobile(mobile ?? "") ?? undefined} />
    </>
  );
}
