"use client";

import { Loader2, UserCheck, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { useFormContext, useWatch } from "react-hook-form";

import Money from "@/components/common/Money";
import FieldErrorText from "@/components/forms/FieldErrorText";
import { Badge } from "@/components/ui/badge";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { invoiceHref } from "@/features/invoicing/links";
import { Link } from "@/i18n/navigation";
import { normalizeMobile } from "@/lib/mobile";

import { useCustomerByMobile } from "../hooks/queries";
import { useOpenDues } from "../hooks/useOpenDues";
import type { InvoiceFormValues } from "../schemas/invoiceForm";

/**
 * Search-first customer entry: typing a valid mobile looks the customer up and fills
 * name/address, so picking an existing customer is faster than creating a duplicate.
 */
export default function CustomerFields() {
  const t = useTranslations("invoicing.form.customer");
  const { control, register, getValues, setValue, formState } = useFormContext<InvoiceFormValues>();
  const mobile = normalizeMobile(useWatch({ control, name: "mobile" }));
  const lookup = useCustomerByMobile(mobile);
  const found = lookup.data ?? null;
  const dues = useOpenDues(mobile);
  const autofilled = useRef({ name: "", address: "" });

  useEffect(() => {
    if (!found) return;
    // Fill fields that are empty or still hold a previous autofill; never overwrite typing.
    const { name, address } = getValues();
    if (!name || name === autofilled.current.name) setValue("name", found.name);
    if (!address || address === autofilled.current.address) setValue("address", found.address);
    autofilled.current = { name: found.name, address: found.address };
  }, [found, getValues, setValue]);

  return (
    <div className="grid gap-4 md:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_minmax(0,1.5fr)]">
      <Field data-invalid={!!formState.errors.mobile}>
        <FieldLabel htmlFor="mobile">{t("mobile")}</FieldLabel>
        <Input
          id="mobile"
          {...register("mobile")}
          inputMode="tel"
          autoComplete="off"
          autoFocus
          placeholder="01XXXXXXXXX"
          aria-invalid={!!formState.errors.mobile}
          aria-describedby="mobile-status"
        />
        <FieldErrorText message={formState.errors.mobile?.message} />
        <div
          id="mobile-status"
          className="flex min-h-6 flex-wrap items-center gap-2 text-xs"
          aria-live="polite"
        >
          {mobile && lookup.isFetching && <Loader2 className="size-3 animate-spin" />}
          {mobile && !lookup.isFetching && found && (
            <Badge variant="secondary">
              <UserCheck />
              {t("existing")}
            </Badge>
          )}
          {mobile && !lookup.isFetching && lookup.isSuccess && !found && (
            <Badge variant="outline">
              <UserPlus />
              {t("new")}
            </Badge>
          )}
          {dues.cents > 0n && (
            <span className="text-error">
              {t("previousDue")} <Money value={dues.total} />
              {" ("}
              {dues.memos.map((m, i) => (
                <span key={m.id}>
                  {i > 0 && ", "}
                  <Link href={invoiceHref(m.id)} target="_blank" className="underline">
                    #{m.memo_no}
                  </Link>
                </span>
              ))}
              {")"}
            </span>
          )}
        </div>
      </Field>
      <Field data-invalid={!!formState.errors.name}>
        <FieldLabel htmlFor="name">{t("name")}</FieldLabel>
        <Input
          id="name"
          {...register("name")}
          autoComplete="off"
          aria-invalid={!!formState.errors.name}
        />
        <FieldErrorText message={formState.errors.name?.message} />
      </Field>
      <Field data-invalid={!!formState.errors.address}>
        <FieldLabel htmlFor="address">{t("address")}</FieldLabel>
        <Input id="address" {...register("address")} autoComplete="off" />
        <FieldErrorText message={formState.errors.address?.message} />
      </Field>
    </div>
  );
}
