"use client";

import { useTranslations } from "next-intl";
import { Controller, useFormContext, useWatch } from "react-hook-form";

import Money from "@/components/common/Money";
import FieldErrorText from "@/components/forms/FieldErrorText";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { invoiceTotals } from "@/lib/money";

import type { InvoiceFormValues } from "../schemas/invoiceForm";

import PaymentMethodSelect from "./PaymentMethodSelect";

function Row({
  label,
  children,
  strong,
}: {
  label: string;
  children: React.ReactNode;
  strong?: boolean;
}) {
  return (
    <div
      className={
        strong ? "flex justify-between text-base font-semibold" : "flex justify-between text-sm"
      }
    >
      <span className={strong ? undefined : "text-muted-foreground"}>{label}</span>
      {children}
    </div>
  );
}

/** Live preview of the totals; the server recomputes them and its numbers are what's saved. */
export default function InvoiceTotalsPanel({
  showAdvance,
  paid,
}: {
  showAdvance: boolean;
  paid?: string;
}) {
  const t = useTranslations("invoicing.form.totals");
  const { control, register, formState } = useFormContext<InvoiceFormValues>();
  const [items, discount, advance] = useWatch({ control, name: ["items", "discount", "advance"] });
  const totals = invoiceTotals(items, discount, showAdvance ? advance : "0");

  return (
    <div className="bg-muted/40 space-y-3 rounded-lg border p-4">
      <Row label={t("subtotal")}>
        <Money value={totals.subtotal} />
      </Row>
      <Field data-invalid={!!formState.errors.discount}>
        <div className="flex items-center justify-between gap-4">
          <FieldLabel htmlFor="discount" className="text-muted-foreground font-normal">
            {t("discount")}
          </FieldLabel>
          <Input
            id="discount"
            {...register("discount")}
            inputMode="decimal"
            placeholder="0"
            className="w-36 text-right tabular-nums"
            aria-invalid={!!formState.errors.discount}
          />
        </div>
        <FieldErrorText message={formState.errors.discount?.message} />
      </Field>
      <Separator />
      <Row label={t("total")} strong>
        <Money value={totals.total} />
      </Row>

      {showAdvance ? (
        <>
          <Field data-invalid={!!formState.errors.advance}>
            <div className="flex items-center justify-between gap-4">
              <FieldLabel htmlFor="advance" className="text-muted-foreground font-normal">
                {t("advance")}
              </FieldLabel>
              <Input
                id="advance"
                {...register("advance")}
                inputMode="decimal"
                placeholder="0"
                className="w-36 text-right tabular-nums"
                aria-invalid={!!formState.errors.advance}
              />
            </div>
            <FieldErrorText message={formState.errors.advance?.message} />
          </Field>
          <div className="flex items-center justify-between gap-4">
            <FieldLabel htmlFor="advanceMethod" className="text-muted-foreground font-normal">
              {t("method")}
            </FieldLabel>
            <div className="w-36">
              <Controller
                control={control}
                name="advanceMethod"
                render={({ field }) => (
                  <PaymentMethodSelect
                    id="advanceMethod"
                    value={field.value}
                    onChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>
          <Separator />
          <Row label={t("due")} strong>
            <Money value={totals.due} className={totals.due > 0n ? "text-error" : undefined} />
          </Row>
        </>
      ) : (
        paid !== undefined && (
          <Row label={t("alreadyPaid")}>
            <Money value={paid} />
          </Row>
        )
      )}
    </div>
  );
}
