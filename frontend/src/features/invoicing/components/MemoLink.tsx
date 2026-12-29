"use client";

import { useTranslations } from "next-intl";

import { useCan } from "@/features/rbac/hooks/useCan";
import { Link } from "@/i18n/navigation";
import { PERMISSIONS } from "@/lib/rbac/permissions";

import { invoiceHref } from "../links";

/** "Memo #12": a link to the memo for those who may open it, plain text for the rest. */
export default function MemoLink({ memo }: { memo: { id: number; memo_no: number } }) {
  const t = useTranslations("invoicing.detail");
  const { can } = useCan();
  const label = t("title", { memo: memo.memo_no });
  if (!can(PERMISSIONS.INVOICE_VIEW)) return <span className="tabular-nums">{label}</span>;
  return (
    <Link href={invoiceHref(memo.id)} className="text-primary tabular-nums hover:underline">
      {label}
    </Link>
  );
}
