"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import Money from "@/components/common/Money";
import FormAlert from "@/components/forms/FormAlert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { moneySign, toCents } from "@/lib/money";

import { useCancelInvoice } from "../hooks/queries";
import type { InvoiceDetail, PaymentMethod } from "../types";

import PaymentMethodSelect from "./PaymentMethodSelect";

/** Financial action: restates memo, customer and refund amount before confirming. */
export default function CancelInvoiceDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: InvoiceDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("invoicing.cancel");
  const mutation = useCancelInvoice(invoice.id);
  const [reason, setReason] = useState("");
  const [method, setMethod] = useState<PaymentMethod>("cash");
  const refund = moneySign(invoice.paid) > 0;
  // Money this memo collected for older ones stays with them.
  const forOlder = (toCents(invoice.received) ?? 0n) - (toCents(invoice.paid) ?? 0n);

  function confirm() {
    mutation.mutate(
      { reason: reason.trim(), refund_method: method },
      {
        onSuccess: () => {
          toast.success(t("success", { memo: invoice.memo_no }));
          onOpenChange(false);
        },
      },
    );
  }

  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title", { memo: invoice.memo_no })}</AlertDialogTitle>
          <AlertDialogDescription>
            {t("description", { customer: invoice.customer.name })}{" "}
            {refund && (
              <>
                {t("refund")}{" "}
                <Money value={invoice.paid} className="text-foreground font-semibold" />
              </>
            )}
            {forOlder > 0n && (
              <span className="mt-2 block">
                {t("keptOnOlder")}{" "}
                <Money value={forOlder} className="text-foreground font-semibold" />
              </span>
            )}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="space-y-4">
          {mutation.error && <FormAlert error={mutation.error} />}
          <Field>
            <FieldLabel htmlFor="cancel-reason">{t("reason")}</FieldLabel>
            <Textarea
              id="cancel-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              autoFocus
            />
          </Field>
          {refund && (
            <Field>
              <FieldLabel htmlFor="refund-method">{t("refundMethod")}</FieldLabel>
              <PaymentMethodSelect id="refund-method" value={method} onChange={setMethod} />
            </Field>
          )}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={!reason.trim() || mutation.isPending}
            onClick={confirm}
          >
            {mutation.isPending && <Loader2 className="animate-spin" />}
            {t("confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
