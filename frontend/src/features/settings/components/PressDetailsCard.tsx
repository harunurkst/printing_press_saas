"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useServerErrors } from "@/hooks/useServerErrors";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useSession } from "@/features/auth/components/SessionContext";

import { useUpdateOrganization } from "../hooks/useUpdateOrganization";

// Limits match the backend Organization model.
const schema = z.object({
  name: z.string().trim().min(1, { error: "validation.required" }).max(200),
  address: z.string().trim().max(1000),
  phone: z.string().trim().max(100, { error: "validation.phoneLength" }),
});
type Values = z.infer<typeof schema>;
const FIELDS = ["name", "address", "phone"];

/** The press's name, address and phone, printed at the top of every memo. */
export default function PressDetailsCard() {
  const t = useTranslations("settings.press");
  const { organization } = useSession();
  const mutation = useUpdateOrganization();
  const { register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: organization.name,
      address: organization.address,
      phone: organization.phone,
    },
  });
  const serverErrors = useServerErrors(setError, FIELDS);

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      const saved = await mutation.mutateAsync(values);
      reset({ name: saved.name, address: saved.address, phone: saved.phone }); // clean form
      toast.success(t("saved"));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Printer className="size-4" />
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="space-y-4">
          <FormAlert messages={serverErrors.messages} />
          <FieldGroup className="grid gap-4 md:grid-cols-2">
            <Field data-invalid={!!formState.errors.name}>
              <FieldLabel htmlFor="press-name">{t("name")}</FieldLabel>
              <Input id="press-name" {...register("name")} aria-invalid={!!formState.errors.name} />
              <FieldErrorText message={formState.errors.name?.message} />
            </Field>
            <Field data-invalid={!!formState.errors.phone}>
              <FieldLabel htmlFor="press-phone">{t("phone")}</FieldLabel>
              <Input
                id="press-phone"
                type="tel"
                {...register("phone")}
                aria-invalid={!!formState.errors.phone}
              />
              <FieldErrorText message={formState.errors.phone?.message} />
            </Field>
            <Field data-invalid={!!formState.errors.address} className="md:col-span-2">
              <FieldLabel htmlFor="press-address">{t("address")}</FieldLabel>
              <Textarea id="press-address" rows={3} {...register("address")} />
              <FieldDescription>{t("addressHint")}</FieldDescription>
              <FieldErrorText message={formState.errors.address?.message} />
            </Field>
          </FieldGroup>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!formState.isDirty || formState.isSubmitting}
              onClick={() => reset()}
            >
              {t("undo")}
            </Button>
            <Button type="submit" disabled={!formState.isDirty || formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {t("save")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
