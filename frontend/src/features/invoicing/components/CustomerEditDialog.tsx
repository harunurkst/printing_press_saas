"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useServerErrors } from "@/hooks/useServerErrors";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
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
import { mobileField } from "@/lib/validation";

import { useUpdateCustomer } from "../hooks/queries";
import type { Customer } from "../types";

const schema = z.object({
  mobile: mobileField,
  name: z.string().trim().min(1, { error: "validation.required" }).max(200),
  address: z.string().trim().max(1000),
});
type Values = z.infer<typeof schema>;

export default function CustomerEditDialog({
  customer,
  open,
  onOpenChange,
}: {
  customer: Customer;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("invoicing.customers");
  const mutation = useUpdateCustomer(customer.id);
  const { register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    values: { mobile: customer.mobile, name: customer.name, address: customer.address },
  });
  const serverErrors = useServerErrors(setError, ["mobile", "name", "address"]);

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      await mutation.mutateAsync(values);
      toast.success(t("saved"));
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
            <DialogTitle>{t("edit")}</DialogTitle>
          </DialogHeader>
          <FieldGroup className="my-4">
            <FormAlert messages={serverErrors.messages} />
            {(["mobile", "name", "address"] as const).map((name) => (
              <Field key={name} data-invalid={!!formState.errors[name]}>
                <FieldLabel htmlFor={`customer-${name}`}>{t(name)}</FieldLabel>
                <Input
                  id={`customer-${name}`}
                  {...register(name)}
                  aria-invalid={!!formState.errors[name]}
                />
                <FieldErrorText message={formState.errors[name]?.message} />
              </Field>
            ))}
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
