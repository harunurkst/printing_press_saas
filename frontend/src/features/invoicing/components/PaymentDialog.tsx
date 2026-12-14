"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useServerErrors } from "@/hooks/useServerErrors";
import Money from "@/components/common/Money";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { centsToAmount, toCents } from "@/lib/money";
import { positiveAmountField } from "@/lib/validation";

import { useAddPayment } from "../hooks/queries";
import { PAYMENT_METHODS, type InvoiceDetail } from "../types";

import PaymentMethodSelect from "./PaymentMethodSelect";

function makeSchema(dueCents: bigint) {
  return z.object({
    amount: positiveAmountField.refine((v) => (toCents(v) ?? 0n) <= dueCents, {
      error: "validation.amountAboveDue",
    }),
    method: z.enum(PAYMENT_METHODS),
    note: z.string().max(255),
  });
}

type Values = z.infer<ReturnType<typeof makeSchema>>;

export default function PaymentDialog({
  invoice,
  open,
  onOpenChange,
}: {
  /** A list row is enough: only id, memo number and due are needed. */
  invoice: Pick<InvoiceDetail, "id" | "memo_no" | "due">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("invoicing.payment");
  const dueCents = toCents(invoice.due) ?? 0n;
  const mutation = useAddPayment(invoice.id);
  const { control, register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(makeSchema(dueCents)),
    values: { amount: centsToAmount(dueCents), method: "cash", note: "" },
  });
  const serverErrors = useServerErrors(setError, ["amount", "method", "note"]);

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync(values);
      toast.success(t("success", { memo: invoice.memo_no }));
      reset();
      onOpenChange(false);
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate>
          <DialogHeader>
            <DialogTitle>{t("title", { memo: invoice.memo_no })}</DialogTitle>
            <DialogDescription>
              {t("due")} <Money value={invoice.due} className="text-foreground font-medium" />
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-4">
            <FormAlert messages={serverErrors.messages} />
            <Field data-invalid={!!formState.errors.amount}>
              <FieldLabel htmlFor="pay-amount">{t("amount")}</FieldLabel>
              <Input
                id="pay-amount"
                {...register("amount")}
                inputMode="decimal"
                autoFocus
                className="text-right text-lg tabular-nums"
                onFocus={(e) => e.target.select()}
              />
              <FieldErrorText message={formState.errors.amount?.message} />
            </Field>
            <Field>
              <FieldLabel htmlFor="pay-method">{t("method")}</FieldLabel>
              <Controller
                control={control}
                name="method"
                render={({ field }) => (
                  <PaymentMethodSelect
                    id="pay-method"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </Field>
            <Field>
              <FieldLabel htmlFor="pay-note">{t("note")}</FieldLabel>
              <Input id="pay-note" {...register("note")} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
