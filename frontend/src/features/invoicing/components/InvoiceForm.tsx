"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Printer, Save } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Controller, FormProvider, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { FormDateInput } from "@/components/forms/DateInput";
import PhoneLink from "@/components/common/PhoneLink";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { enterToNextField } from "@/components/forms/useEnterToNextField";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useRouter } from "@/i18n/navigation";
import { todayInDhaka } from "@/lib/dates";
import { normalizeMobile } from "@/lib/mobile";
import { useServerErrors } from "@/hooks/useServerErrors";
import { invoiceHref, invoicePrintHref } from "@/features/invoicing/links";

import { useCreateInvoice, useSections, useUpdateInvoice } from "../hooks/queries";
import {
  EMPTY_ITEM,
  INVOICE_FORM_FIELDS,
  INVOICE_SERVER_FIELDS,
  fromInvoice,
  makeInvoiceFormSchema,
  toCreateInput,
  toUpdateInput,
  type InvoiceFormValues,
} from "../schemas/invoiceForm";
import { useOpenDues } from "../hooks/useOpenDues";
import { CHANNELS, type InvoiceDetail } from "../types";

import CustomerFields from "./CustomerFields";
import InvoiceItemsEditor from "./InvoiceItemsEditor";
import InvoiceTotalsPanel from "./InvoiceTotalsPanel";

// A select item cannot have an empty value.
const NO_CHANNEL = "none";

type Props = {
  invoice?: InvoiceDetail;
  /** New memo only: mobile carried over from a search that found no memos. */
  initialMobile?: string;
};

function emptyValues(mobile = ""): InvoiceFormValues {
  return {
    mobile,
    name: "",
    address: "",
    date: todayInDhaka(),
    deliveryDate: "",
    paymentDueDate: "",
    items: [EMPTY_ITEM],
    discount: "",
    advance: "",
    advanceMethod: "cash",
    note: "",
    assignedTo: "",
    channel: "",
  };
}

/** New memo (no `invoice`) or edit an existing one. One screen, keyboard-first. */
export default function InvoiceForm({ invoice, initialMobile }: Props) {
  const t = useTranslations("invoicing.form");
  const tChannel = useTranslations("invoicing.channel");
  const router = useRouter();
  const isEdit = invoice !== undefined;
  const sections = useSections();
  const create = useCreateInvoice();
  const update = useUpdateInvoice(invoice?.id ?? 0);
  const printAfterSave = useRef(false);

  // The mobile is inside the form, but the form's rules depend on that customer's dues.
  const [typedMobile, setTypedMobile] = useState(invoice ? "" : (initialMobile ?? ""));
  const dues = useOpenDues(isEdit ? null : normalizeMobile(typedMobile));

  const form = useForm<InvoiceFormValues>({
    resolver: zodResolver(makeInvoiceFormSchema(dues.cents)),
    defaultValues: invoice ? fromInvoice(invoice) : emptyValues(initialMobile),
    mode: "onTouched",
  });
  const { control, register, handleSubmit, setError, getValues, setValue, formState } = form;
  const mobileValue = useWatch({ control, name: "mobile" });
  if (mobileValue !== typedMobile) setTypedMobile(mobileValue);
  const serverErrors = useServerErrors(setError, INVOICE_FORM_FIELDS, INVOICE_SERVER_FIELDS);

  // Inactive sections stay listed only where an existing line already uses them.
  const usedSectionIds = new Set((invoice?.items ?? []).map((i) => i.section.id));
  const sectionChoices = (sections.data ?? []).filter(
    (s) => s.is_active || usedSectionIds.has(s.id),
  );

  useEffect(() => {
    // Preselect the first section so the common case needs no extra keystrokes.
    const first = sections.data?.find((s) => s.is_active);
    if (!getValues("items.0.section") && first) setValue("items.0.section", String(first.id));
  }, [sections.data, getValues, setValue]);

  async function onSubmit(values: InvoiceFormValues) {
    serverErrors.clear();
    try {
      const saved = isEdit
        ? await update.mutateAsync(toUpdateInput(values))
        : await create.mutateAsync(toCreateInput(values));
      toast.success(t(isEdit ? "updated" : "saved", { memo: saved.memo_no }));
      router.push(printAfterSave.current ? invoicePrintHref(saved.id) : invoiceHref(saved.id));
    } catch (error) {
      serverErrors.show(error);
    } finally {
      printAfterSave.current = false;
    }
  }

  const saving = formState.isSubmitting;

  return (
    <FormProvider {...form}>
      <form
        onSubmit={(e) => void handleSubmit(onSubmit)(e)}
        onKeyDown={enterToNextField}
        noValidate
        className="space-y-4"
      >
        <FormAlert messages={serverErrors.messages} />

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("customer.title")}</CardTitle>
          </CardHeader>
          <CardContent>
            {isEdit ? (
              <p className="text-sm">
                <span className="font-medium">{invoice.customer.name}</span>
                <span className="text-muted-foreground">
                  {" · "}
                  <PhoneLink mobile={invoice.customer.mobile} />
                </span>
                {invoice.customer.address && (
                  <span className="text-muted-foreground"> · {invoice.customer.address}</span>
                )}
              </p>
            ) : (
              <CustomerFields />
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t("details")}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-3 lg:max-w-3xl">
              <Field data-invalid={!!formState.errors.date}>
                <FieldLabel htmlFor="date">{t("date")}</FieldLabel>
                <FormDateInput id="date" control={control} name="date" max={todayInDhaka()} />
                <FieldErrorText message={formState.errors.date?.message} />
              </Field>
              <Field data-invalid={!!formState.errors.deliveryDate}>
                <FieldLabel htmlFor="deliveryDate">{t("deliveryDate")}</FieldLabel>
                <FormDateInput id="deliveryDate" control={control} name="deliveryDate" />
                <FieldErrorText message={formState.errors.deliveryDate?.message} />
              </Field>
              <Field data-invalid={!!formState.errors.paymentDueDate}>
                <FieldLabel htmlFor="paymentDueDate">{t("paymentDueDate")}</FieldLabel>
                <FormDateInput id="paymentDueDate" control={control} name="paymentDueDate" />
                <FieldErrorText message={formState.errors.paymentDueDate?.message} />
              </Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-3 lg:max-w-3xl">
              <Field data-invalid={!!formState.errors.assignedTo}>
                <FieldLabel htmlFor="assignedTo">{t("assignedTo")}</FieldLabel>
                <Input
                  id="assignedTo"
                  maxLength={100}
                  autoComplete="off"
                  placeholder={t("assignedToPlaceholder")}
                  {...register("assignedTo")}
                />
                <FieldErrorText message={formState.errors.assignedTo?.message} />
              </Field>
              <Field>
                <FieldLabel htmlFor="channel">{tChannel("label")}</FieldLabel>
                <Controller
                  control={control}
                  name="channel"
                  render={({ field }) => (
                    <Select
                      value={field.value || NO_CHANNEL}
                      onValueChange={(v) => field.onChange(v === NO_CHANNEL ? "" : v)}
                    >
                      <SelectTrigger id="channel" className="w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NO_CHANNEL}>{tChannel("none")}</SelectItem>
                        {CHANNELS.map((c) => (
                          <SelectItem key={c} value={c}>
                            {tChannel(c)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}
                />
              </Field>
            </div>
            <InvoiceItemsEditor sections={sectionChoices} />
          </CardContent>
        </Card>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <Field>
            <FieldLabel htmlFor="note">{t("note")}</FieldLabel>
            <Textarea id="note" rows={4} {...register("note")} placeholder={t("notePlaceholder")} />
          </Field>
          <InvoiceTotalsPanel showAdvance={!isEdit} paid={invoice?.paid} dues={dues} />
        </div>

        <div className="bg-background/95 sticky bottom-0 -mx-4 flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 backdrop-blur md:-mx-6 md:px-6">
          <p className="text-muted-foreground hidden text-xs sm:block">{t("keyboardHint")}</p>
          <div className="ml-auto flex gap-2">
            <Button type="button" variant="ghost" onClick={() => router.back()} disabled={saving}>
              {t("cancel")}
            </Button>
            <Button
              type="submit"
              variant="outline"
              disabled={saving}
              onClick={() => {
                printAfterSave.current = true;
              }}
            >
              <Printer />
              {t("saveAndPrint")}
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="animate-spin" /> : <Save />}
              {t("save")}
            </Button>
          </div>
        </div>
      </form>
    </FormProvider>
  );
}
