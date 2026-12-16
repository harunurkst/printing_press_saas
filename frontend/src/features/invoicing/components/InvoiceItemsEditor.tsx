"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { KeyboardEvent } from "react";
import { Controller, useFieldArray, useFormContext, useWatch } from "react-hook-form";

import Money from "@/components/common/Money";
import FieldErrorText from "@/components/forms/FieldErrorText";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { itemTotal } from "@/lib/money";

import { EMPTY_ITEM, type InvoiceFormValues } from "../schemas/invoiceForm";
import type { Section } from "../types";

import SectionSelect from "./SectionSelect";

export default function InvoiceItemsEditor({ sections }: { sections: readonly Section[] }) {
  const t = useTranslations("invoicing.form.items");
  const { control, register, setFocus, setValue, formState, getValues } =
    useFormContext<InvoiceFormValues>();
  const { fields, append: appendRow, remove } = useFieldArray({ control, name: "items" });
  const items = useWatch({ control, name: "items" });
  const errors = formState.errors.items;

  // A new line usually belongs to the same section as the one above: copy it, so the common
  // case needs no extra keystrokes.
  function append(options: { focusName: `items.${number}.description` }) {
    const last = getValues("items").at(-1);
    appendRow({ ...EMPTY_ITEM, section: last?.section ?? "" }, options);
  }

  // Switch a line between quantity x rate and a price typed in by hand.
  function togglePriceMode(index: number) {
    const item = getValues(`items.${index}`);
    const toTotal = item.priceMode === "rate";
    setValue(`items.${index}.priceMode`, toTotal ? "total" : "rate");
    setValue(`items.${index}.unitPrice`, "");
    setValue(`items.${index}.amount`, "");
    // The pre-filled "1" is only there for quantity x rate.
    if (toTotal && item.quantity === "1") setValue(`items.${index}.quantity`, "");
    if (!toTotal && !item.quantity) setValue(`items.${index}.quantity`, "1");
    // After the row has re-rendered with its new input.
    setTimeout(() => setFocus(`items.${index}.${toTotal ? "amount" : "unitPrice"}`));
  }

  // Enter in a row's price moves to the next row, adding one at the end (fast data entry).
  function onPriceKeyDown(event: KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key !== "Enter" || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    if (index === fields.length - 1) {
      append({ focusName: `items.${index + 1}.description` });
    } else {
      setFocus(`items.${index + 1}.description`);
    }
  }

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-lg border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">#</TableHead>
              <TableHead className="w-40">{t("section")}</TableHead>
              <TableHead>{t("description")}</TableHead>
              <TableHead className="w-24 text-right">{t("gsm")}</TableHead>
              <TableHead className="w-28 text-right">{t("quantity")}</TableHead>
              <TableHead className="w-36 text-right">{t("unitPrice")}</TableHead>
              <TableHead className="w-36 text-right">{t("lineTotal")}</TableHead>
              <TableHead className="w-12">
                <span className="sr-only">{t("remove")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {fields.map((field, index) => {
              const row = items.at(index); // undefined for a moment right after append
              const total = row ? itemTotal(row) : null;
              const manual = row?.priceMode === "total";
              const rowErrors = errors?.[index];
              return (
                <TableRow key={field.id} className="align-top">
                  <TableCell className="text-muted-foreground pt-4">{index + 1}</TableCell>
                  <TableCell>
                    <Controller
                      control={control}
                      name={`items.${index}.section`}
                      render={({ field: section, fieldState }) => (
                        <SectionSelect
                          sections={sections}
                          value={section.value}
                          onChange={section.onChange}
                          placeholder={t("sectionPlaceholder")}
                          invalid={fieldState.invalid}
                          ariaLabel={t("sectionOf", { n: index + 1 })}
                        />
                      )}
                    />
                    <FieldErrorText message={rowErrors?.section?.message} />
                  </TableCell>
                  <TableCell>
                    <Input
                      {...register(`items.${index}.description`)}
                      aria-label={t("descriptionOf", { n: index + 1 })}
                      aria-invalid={!!rowErrors?.description}
                      placeholder={t("descriptionPlaceholder")}
                    />
                    <FieldErrorText message={rowErrors?.description?.message} />
                  </TableCell>
                  <TableCell>
                    <Input
                      {...register(`items.${index}.gsm`)}
                      aria-label={t("gsmOf", { n: index + 1 })}
                      aria-invalid={!!rowErrors?.gsm}
                      inputMode="numeric"
                      placeholder="—"
                      className="text-right tabular-nums"
                    />
                    <FieldErrorText message={rowErrors?.gsm?.message} />
                  </TableCell>
                  <TableCell>
                    <Input
                      {...register(`items.${index}.quantity`)}
                      aria-label={t("quantityOf", { n: index + 1 })}
                      aria-invalid={!!rowErrors?.quantity}
                      inputMode="decimal"
                      className="text-right tabular-nums"
                    />
                    <FieldErrorText message={rowErrors?.quantity?.message} />
                  </TableCell>
                  <TableCell>
                    {manual ? (
                      <div className="text-muted-foreground pt-2 text-right">—</div>
                    ) : (
                      <>
                        <Input
                          {...register(`items.${index}.unitPrice`)}
                          aria-label={t("unitPriceOf", { n: index + 1 })}
                          aria-invalid={!!rowErrors?.unitPrice}
                          inputMode="decimal"
                          className="text-right tabular-nums"
                          data-enter="custom"
                          onKeyDown={(e) => onPriceKeyDown(e, index)}
                        />
                        <FieldErrorText message={rowErrors?.unitPrice?.message} />
                      </>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col items-end gap-1">
                      {manual ? (
                        <>
                          <Input
                            {...register(`items.${index}.amount`)}
                            aria-label={t("amountOf", { n: index + 1 })}
                            aria-invalid={!!rowErrors?.amount}
                            inputMode="decimal"
                            className="text-right tabular-nums"
                            data-enter="custom"
                            onKeyDown={(e) => onPriceKeyDown(e, index)}
                          />
                          <FieldErrorText message={rowErrors?.amount?.message} />
                        </>
                      ) : (
                        <div className="pt-2">{total === null ? "—" : <Money value={total} />}</div>
                      )}
                      <Button
                        type="button"
                        variant="link"
                        size="sm"
                        className="h-auto p-0 text-xs"
                        onClick={() => togglePriceMode(index)}
                      >
                        {t(manual ? "useRate" : "typePrice")}
                      </Button>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => remove(index)}
                      disabled={fields.length === 1}
                      aria-label={t("removeRow", { n: index + 1 })}
                      tabIndex={-1}
                    >
                      <Trash2 />
                    </Button>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <FieldErrorText message={errors?.root?.message ?? errors?.message} />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={() => append({ focusName: `items.${fields.length}.description` })}
      >
        <Plus />
        {t("add")}
      </Button>
    </div>
  );
}
