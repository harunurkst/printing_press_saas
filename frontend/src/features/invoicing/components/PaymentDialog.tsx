"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FormDateInput } from "@/components/forms/DateInput";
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
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { todayInDhaka } from "@/lib/dates";
import { centsToAmount, moneySign, toCents } from "@/lib/money";
import { positiveAmountField } from "@/lib/validation";

import { useAddPayment, useInvoice } from "../hooks/queries";
import { nextDueDateField } from "../schemas/nextDueDate";
import { PAYMENT_METHODS, type InvoiceDetail } from "../types";

import PaymentMethodSelect from "./PaymentMethodSelect";

function makeSchema(balanceCents: bigint, today: string) {
  return z.object({
    amount: positiveAmountField.refine((v) => (toCents(v) ?? 0n) <= balanceCents, {
      error: "validation.amountAboveDue",
    }),
    method: z.enum(PAYMENT_METHODS),
    note: z.string().max(255),
    nextDueDate: nextDueDateField(today, ""),
  });
}

type Values = z.infer<ReturnType<typeof makeSchema>>;

export default function PaymentDialog({
  invoice,
  open,
  onOpenChange,
}: {
  /** A list row is enough; older dues are loaded with the memo. */
  invoice: Pick<InvoiceDetail, "id" | "memo_no" | "due">;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("invoicing.payment");
  // Older unpaid memos of the customer are paid first, so the limit includes them.
  const detail = useInvoice(open ? invoice.id : null).data;
  const older = (detail?.previous_memos ?? []).filter((m) => moneySign(m.due) > 0);
  const balance = detail?.balance ?? invoice.due;
  const balanceCents = toCents(balance) ?? 0n;
  const today = todayInDhaka();
  // A promise whose day has passed is left blank, so staff ask for a new one.
  const saved = detail?.payment_due_date ?? "";
  const promised = saved >= today ? saved : "";
  const mutation = useAddPayment(invoice.id);
  const { control, register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(makeSchema(balanceCents, today)),
    values: {
      amount: centsToAmount(balanceCents),
      method: "cash",
      note: "",
      nextDueDate: promised,
    },
  });
  // A newer unpaid memo holds the customer's payment date, so none is asked for here.
  const askDate = detail?.latest_due_memo === null;
  const left = balanceCents - (toCents(useWatch({ control, name: "amount" })) ?? 0n);
  const serverErrors = useServerErrors(setError, ["amount", "method", "note", "nextDueDate"], {
    next_due_date: "nextDueDate",
  });

  async function onSubmit({ nextDueDate, ...values }: Values) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync({
        ...values,
        next_due_date: left > 0n && askDate ? nextDueDate || null : null,
      });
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
              {t("due")} <Money value={balance} className="text-foreground font-medium" />
            </DialogDescription>
            {older.length > 0 && (
              <div className="text-muted-foreground text-sm">
                <p>{t("oldestFirst")}</p>
                <ul>
                  {[...older, detail ?? invoice].map((m) => (
                    <li key={m.id} className="flex justify-between">
                      <span>#{m.memo_no}</span>
                      <Money value={m.due} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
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
            {left > 0n && askDate && (
              <Field data-invalid={!!formState.errors.nextDueDate}>
                <FieldLabel htmlFor="pay-next-date">{t("nextDueDate")}</FieldLabel>
                <FormDateInput
                  id="pay-next-date"
                  control={control}
                  name="nextDueDate"
                  min={today}
                />
                <FieldDescription>
                  {t("left")} <Money value={left} />
                </FieldDescription>
                <FieldErrorText message={formState.errors.nextDueDate?.message} />
              </Field>
            )}
            <Field>
              <FieldLabel htmlFor="pay-note">{t("note")}</FieldLabel>
              <Input id="pay-note" {...register("note")} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!detail || formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
