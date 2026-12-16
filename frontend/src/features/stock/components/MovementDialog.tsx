"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { FormDateInput } from "@/components/forms/DateInput";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { enterToNextField } from "@/components/forms/useEnterToNextField";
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
import { useServerErrors } from "@/hooks/useServerErrors";
import { todayInDhaka } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";
import { amountField, isoDateField, positiveQuantityField, quantityField } from "@/lib/validation";

import { useRecordMovement } from "../hooks/queries";
import type { MovementInput, MovementType, StockItem } from "../types";

// One form, three verbs. `quantity` is the amount moved (in/out) or the counted stock (adjust).
const schema = z.object({
  quantity: quantityField,
  unitCost: z.union([z.literal(""), amountField]),
  date: isoDateField,
  note: z.string().trim().max(255),
});
type Values = z.infer<typeof schema>;

const refined = (type: MovementType) =>
  schema.superRefine((v, ctx) => {
    if (type !== "adjust" && !positiveQuantityField.safeParse(v.quantity).success) {
      ctx.addIssue({ code: "custom", path: ["quantity"], message: "validation.quantity" });
    }
    if (type === "adjust" && !v.note) {
      ctx.addIssue({ code: "custom", path: ["note"], message: "validation.adjustReason" });
    }
  });

function toInput(type: MovementType, v: Values): MovementInput {
  const common = { date: v.date, note: v.note };
  if (type === "in")
    return { type, ...common, quantity: v.quantity, unit_cost: v.unitCost || null };
  if (type === "out") return { type, ...common, quantity: v.quantity };
  return { type, ...common, counted: v.quantity };
}

export default function MovementDialog({
  type,
  item,
  onClose,
}: {
  type: MovementType;
  item: StockItem;
  onClose: () => void;
}) {
  const t = useTranslations(`stock.move.${type}`);
  const tm = useTranslations("stock.move");
  const tUnit = useTranslations("stock.units");
  const mutation = useRecordMovement();
  const { control, register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(refined(type)),
    defaultValues: { quantity: "", unitCost: "", date: todayInDhaka(), note: "" },
  });
  // The API calls the adjust field `counted` and the cost `unit_cost`.
  const serverErrors = useServerErrors(setError, Object.keys(schema.shape), {
    counted: "quantity",
    unit_cost: "unitCost",
  });

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync({ itemId: item.id, input: toInput(type, values) });
      toast.success(t("saved", { item: item.name }));
      onClose();
    } catch (error) {
      serverErrors.show(error);
    }
  }

  const unit = tUnit(item.unit);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          onKeyDown={enterToNextField}
          noValidate
        >
          <DialogHeader>
            <DialogTitle>{t("title", { item: item.name })}</DialogTitle>
            <DialogDescription>
              {tm("onHand", { quantity: formatQuantity(item.on_hand), unit })}
            </DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-4">
            <FormAlert messages={serverErrors.messages} />
            <div className="grid grid-cols-2 gap-4">
              <Field data-invalid={!!formState.errors.quantity}>
                <FieldLabel htmlFor="move-quantity">{t("quantity", { unit })}</FieldLabel>
                <Input
                  id="move-quantity"
                  autoFocus
                  inputMode="decimal"
                  className="text-right tabular-nums"
                  {...register("quantity")}
                  aria-invalid={!!formState.errors.quantity}
                />
                <FieldErrorText message={formState.errors.quantity?.message} />
              </Field>
              {type === "in" ? (
                <Field data-invalid={!!formState.errors.unitCost}>
                  <FieldLabel htmlFor="move-cost">{tm("unitCost", { unit })}</FieldLabel>
                  <Input
                    id="move-cost"
                    inputMode="decimal"
                    className="text-right tabular-nums"
                    {...register("unitCost")}
                    aria-invalid={!!formState.errors.unitCost}
                  />
                  <FieldErrorText message={formState.errors.unitCost?.message} />
                </Field>
              ) : (
                <Field data-invalid={!!formState.errors.date}>
                  <FieldLabel htmlFor="move-date">{tm("date")}</FieldLabel>
                  <FormDateInput
                    id="move-date"
                    control={control}
                    name="date"
                    max={todayInDhaka()}
                  />
                  <FieldErrorText message={formState.errors.date?.message} />
                </Field>
              )}
            </div>
            {type === "in" && (
              <Field data-invalid={!!formState.errors.date}>
                <FieldLabel htmlFor="move-date">{tm("date")}</FieldLabel>
                <FormDateInput id="move-date" control={control} name="date" max={todayInDhaka()} />
                <FieldErrorText message={formState.errors.date?.message} />
              </Field>
            )}
            <Field data-invalid={!!formState.errors.note}>
              <FieldLabel htmlFor="move-note">{t("note")}</FieldLabel>
              <Input id="move-note" {...register("note")} aria-invalid={!!formState.errors.note} />
              <FieldErrorText message={formState.errors.note?.message} />
            </Field>
            {type === "in" && <FieldDescription>{tm("expenseHint")}</FieldDescription>}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {tm("cancel")}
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
