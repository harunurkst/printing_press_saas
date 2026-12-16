"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FormDateInput } from "@/components/forms/DateInput";
import { useServerErrors } from "@/hooks/useServerErrors";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { enterToNextField } from "@/components/forms/useEnterToNextField";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import PaymentMethodSelect from "@/features/invoicing/components/PaymentMethodSelect";
import { PAYMENT_METHODS } from "@/features/invoicing/types";
import { todayInDhaka } from "@/lib/dates";
import { isoDateField, positiveAmountField } from "@/lib/validation";

import { useCategories, useRecordEntry } from "../hooks/queries";
import type { EntryKind } from "../types";

const schema = z.object({
  category: z.string().min(1, { error: "validation.category" }),
  amount: positiveAmountField,
  method: z.enum(PAYMENT_METHODS),
  date: isoDateField,
  note: z.string().max(255),
});
type Values = z.infer<typeof schema>;

export default function EntryDialog({
  kind,
  open,
  onOpenChange,
}: {
  kind: EntryKind;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations(`finance.${kind}`);
  const tf = useTranslations("finance.entry");
  const categories = useCategories(kind);
  const mutation = useRecordEntry(kind);
  const { control, register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { category: "", amount: "", method: "cash", date: todayInDhaka(), note: "" },
  });
  const serverErrors = useServerErrors(setError, Object.keys(schema.shape));

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync({ ...values, category: Number(values.category) });
      toast.success(t("saved"));
      reset({ ...values, amount: "", note: "" }); // keep category/method/date for the next entry
      onOpenChange(false);
    } catch (error) {
      serverErrors.show(error);
    }
  }

  const active = (categories.data ?? []).filter((c) => c.is_active);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          onKeyDown={enterToNextField}
          noValidate
        >
          <DialogHeader>
            <DialogTitle>{t("add")}</DialogTitle>
          </DialogHeader>
          <FieldGroup className="my-4">
            <FormAlert messages={serverErrors.messages} />
            <Field data-invalid={!!formState.errors.category}>
              <FieldLabel htmlFor="entry-category">{tf("category")}</FieldLabel>
              <Controller
                control={control}
                name="category"
                render={({ field, fieldState }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger
                      id="entry-category"
                      className="w-full"
                      aria-invalid={fieldState.invalid}
                    >
                      <SelectValue placeholder={tf("categoryPlaceholder")} />
                    </SelectTrigger>
                    <SelectContent>
                      {active.map((c) => (
                        <SelectItem key={c.id} value={String(c.id)}>
                          {c.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldErrorText message={formState.errors.category?.message} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={!!formState.errors.amount}>
                <FieldLabel htmlFor="entry-amount">{tf("amount")}</FieldLabel>
                <Input
                  id="entry-amount"
                  {...register("amount")}
                  inputMode="decimal"
                  className="text-right tabular-nums"
                  aria-invalid={!!formState.errors.amount}
                />
                <FieldErrorText message={formState.errors.amount?.message} />
              </Field>
              <Field>
                <FieldLabel htmlFor="entry-method">{tf("method")}</FieldLabel>
                <Controller
                  control={control}
                  name="method"
                  render={({ field }) => (
                    <PaymentMethodSelect
                      id="entry-method"
                      value={field.value}
                      onChange={field.onChange}
                    />
                  )}
                />
              </Field>
            </div>
            <Field data-invalid={!!formState.errors.date}>
              <FieldLabel htmlFor="entry-date">{tf("date")}</FieldLabel>
              <FormDateInput id="entry-date" control={control} name="date" max={todayInDhaka()} />
              <FieldErrorText message={formState.errors.date?.message} />
            </Field>
            <Field>
              <FieldLabel htmlFor="entry-note">{tf("note")}</FieldLabel>
              <Input id="entry-note" {...register("note")} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tf("cancel")}
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {tf("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
