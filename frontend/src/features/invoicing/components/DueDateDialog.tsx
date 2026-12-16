"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FormDateInput } from "@/components/forms/DateInput";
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
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { useServerErrors } from "@/hooks/useServerErrors";
import { todayInDhaka } from "@/lib/dates";

import { useSetPaymentDueDate } from "../hooks/queries";
import { nextDueDateField } from "../schemas/nextDueDate";
import type { InvoiceDetail } from "../types";

/** Set or move the day the customer promised to pay the rest. */
export default function DueDateDialog({
  invoice,
  open,
  onOpenChange,
}: {
  invoice: InvoiceDetail;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("invoicing.dueDate");
  const current = invoice.payment_due_date ?? "";
  const mutation = useSetPaymentDueDate(invoice.id);
  const { control, handleSubmit, setError, formState } = useForm({
    resolver: zodResolver(z.object({ date: nextDueDateField(todayInDhaka(), current) })),
    values: { date: current },
  });
  const serverErrors = useServerErrors(setError, ["date"], { payment_due_date: "date" });

  async function onSubmit({ date }: { date: string }) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync(date || null);
      toast.success(t("success", { memo: invoice.memo_no }));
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
          <div className="my-4 space-y-4">
            <FormAlert messages={serverErrors.messages} />
            <Field data-invalid={!!formState.errors.date}>
              <FieldLabel htmlFor="next-due-date">{t("date")}</FieldLabel>
              <FormDateInput
                id="next-due-date"
                control={control}
                name="date"
                min={todayInDhaka()}
                autoFocus
              />
              <FieldDescription>{t("hint")}</FieldDescription>
              <FieldErrorText message={formState.errors.date?.message} />
            </Field>
          </div>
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
