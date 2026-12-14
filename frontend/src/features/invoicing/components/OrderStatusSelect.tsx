"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useErrorText } from "@/hooks/useErrorText";

import { useSetOrderStatus } from "../hooks/queries";
import { ORDER_STATUSES, type InvoiceDetail, type OrderStatus } from "../types";

/** Changes the job's stage straight away; any stage may be picked (e.g. back to Working). */
export default function OrderStatusSelect({ invoice }: { invoice: InvoiceDetail }) {
  const t = useTranslations("invoicing.orderStatus");
  const errorText = useErrorText();
  const mutation = useSetOrderStatus(invoice.id);

  function change(value: string) {
    mutation.mutate(value as OrderStatus, {
      onSuccess: (saved) => toast.success(t("changed", { status: t(saved.order_status) })),
      onError: (error) => toast.error(errorText(error)),
    });
  }

  return (
    <Select value={invoice.order_status} onValueChange={change} disabled={mutation.isPending}>
      <SelectTrigger className="w-36" aria-label={t("label")}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ORDER_STATUSES.map((s) => (
          <SelectItem key={s} value={s}>
            {t(s)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
