"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerErrors } from "@/hooks/useServerErrors";
import { quantityField } from "@/lib/validation";

import { useSaveItem } from "../hooks/queries";
import { UNITS, type StockItem } from "../types";

const schema = z.object({
  name: z.string().trim().min(1, { error: "validation.required" }).max(150),
  unit: z.enum(UNITS),
  reorder_level: quantityField,
  is_active: z.enum(["yes", "no"]),
});
type Values = z.infer<typeof schema>;

/** Add a stock item, or edit one (`item` given). The unit can't change after creation. */
export default function StockItemDialog({
  item,
  open,
  onOpenChange,
}: {
  item?: StockItem;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("stock.item");
  const tUnit = useTranslations("stock.units");
  const mutation = useSaveItem();
  const { control, register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? "",
      unit: item?.unit ?? "ream",
      reorder_level: item ? item.reorder_level.replace(/\.?0+$/, "") || "0" : "0",
      is_active: item && !item.is_active ? "no" : "yes",
    },
  });
  const serverErrors = useServerErrors(setError, Object.keys(schema.shape));

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync({
        id: item?.id,
        input: { ...values, is_active: values.is_active === "yes" },
      });
      toast.success(t("saved"));
      onOpenChange(false);
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form
          onSubmit={(e) => void handleSubmit(onSubmit)(e)}
          onKeyDown={enterToNextField}
          noValidate
        >
          <DialogHeader>
            <DialogTitle>{item ? t("editTitle") : t("addTitle")}</DialogTitle>
            <DialogDescription>{t("dialogDescription")}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-4">
            <FormAlert messages={serverErrors.messages} />
            <Field data-invalid={!!formState.errors.name}>
              <FieldLabel htmlFor="item-name">{t("name")}</FieldLabel>
              <Input
                id="item-name"
                autoFocus
                placeholder={t("namePlaceholder")}
                {...register("name")}
                aria-invalid={!!formState.errors.name}
              />
              <FieldErrorText message={formState.errors.name?.message} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="item-unit">{t("unit")}</FieldLabel>
                <Controller
                  control={control}
                  name="unit"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange} disabled={!!item}>
                      <SelectTrigger id="item-unit" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {UNITS.map((u) => (
                          <SelectItem key={u} value={u}>
                            {tUnit(u)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
                {item && <FieldDescription>{t("unitFixed")}</FieldDescription>}
              </Field>
              <Field data-invalid={!!formState.errors.reorder_level}>
                <FieldLabel htmlFor="item-reorder">{t("reorderLevel")}</FieldLabel>
                <Input
                  id="item-reorder"
                  inputMode="decimal"
                  className="text-right tabular-nums"
                  {...register("reorder_level")}
                  aria-invalid={!!formState.errors.reorder_level}
                />
                <FieldErrorText message={formState.errors.reorder_level?.message} />
              </Field>
            </div>
            <FieldDescription>{t("reorderHint")}</FieldDescription>
            {item && (
              <Field>
                <FieldLabel htmlFor="item-active">{t("status")}</FieldLabel>
                <Controller
                  control={control}
                  name="is_active"
                  render={({ field }) => (
                    <Select value={field.value} onValueChange={field.onChange}>
                      <SelectTrigger id="item-active" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="yes">{t("active")}</SelectItem>
                        <SelectItem value="no">{t("inactive")}</SelectItem>
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
