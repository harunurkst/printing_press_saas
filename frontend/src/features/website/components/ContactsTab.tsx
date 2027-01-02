"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Printer, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerErrors } from "@/hooks/useServerErrors";
import { SITE_NAME } from "@/lib/constants";
import { normalizeMobile } from "@/lib/mobile";

import { useWebsiteMutation } from "../hooks/queries";
import * as api from "../services/websiteService";
import type { EditorSite } from "../types";

import PhotoButton from "./PhotoButton";
import { useRun } from "./useRun";

const PHONE = /^\+?[0-9][0-9 -]{2,19}$/; // as the backend
const lines = (text: string) =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

// Limits match the backend Website model and serializer.
const schema = z.object({
  site_name: z.string().trim().max(100),
  phones: z.string().refine((v) => lines(v).length <= 6 && lines(v).every((p) => PHONE.test(p)), {
    error: "validation.phones",
  }),
  whatsapp: z
    .string()
    .trim()
    .refine((v) => v === "" || normalizeMobile(v) !== null, { error: "validation.mobile" }),
  designer_count: z
    .string()
    .trim()
    .regex(/^\d{1,3}$/, { error: "validation.designerCount" }),
});
type Values = z.infer<typeof schema>;
const FIELDS = Object.keys(schema.shape);

const toValues = (site: EditorSite): Values => ({
  site_name: site.site_name,
  phones: site.phones.join("\n"),
  whatsapp: site.whatsapp,
  designer_count: String(site.designer_count),
});

/** Name, logo and how visitors reach the press. */
export default function ContactsTab({ site }: { site: EditorSite }) {
  const t = useTranslations("website.contacts");
  const save = useWebsiteMutation(api.updateWebsite);
  const uploadLogo = useWebsiteMutation(api.uploadLogo);
  const removeLogo = useWebsiteMutation(api.removeLogo);
  const logo = useRun();
  const { register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: toValues(site),
  });
  const serverErrors = useServerErrors(setError, FIELDS);
  const { errors } = formState;

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      const saved = await save.mutateAsync({
        site_name: values.site_name,
        phones: lines(values.phones),
        whatsapp: values.whatsapp,
        designer_count: Number(values.designer_count),
      });
      reset(toValues(saved));
      toast.success(t("saved"));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <div className="max-w-3xl space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("logo")}</CardTitle>
          <CardDescription>{t("logoHint")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center gap-4">
          <div className="bg-muted flex h-16 w-32 items-center justify-center rounded-lg border p-2">
            {site.logo_url ? (
              // Any shape of logo, fitted in the box as in the site's header.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={site.logo_url}
                alt={t("logo")}
                className="max-h-full max-w-full object-contain"
              />
            ) : (
              <Printer aria-hidden className="text-muted-foreground size-6" />
            )}
          </div>
          <PhotoButton
            label={site.logo_url ? t("changeLogo") : t("addLogo")}
            busy={logo.busy}
            onPick={(file) => void logo.run(() => uploadLogo.mutateAsync(file))}
          />
          {site.logo_url && (
            <Button
              variant="ghost"
              size="sm"
              disabled={logo.busy}
              onClick={() => void logo.run(() => removeLogo.mutateAsync())}
            >
              <X />
              {t("removeLogo")}
            </Button>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="space-y-4">
            <FormAlert messages={serverErrors.messages} />
            <FieldGroup className="grid gap-4 md:grid-cols-2">
              <Field data-invalid={!!errors.site_name}>
                <FieldLabel htmlFor="site-name">{t("siteName")}</FieldLabel>
                <Input
                  id="site-name"
                  placeholder={SITE_NAME}
                  {...register("site_name")}
                  aria-invalid={!!errors.site_name}
                />
                <FieldDescription>{t("siteNameHint")}</FieldDescription>
                <FieldErrorText message={errors.site_name?.message} />
              </Field>
              <Field data-invalid={!!errors.designer_count}>
                <FieldLabel htmlFor="site-designers">{t("designers")}</FieldLabel>
                <Input
                  id="site-designers"
                  inputMode="numeric"
                  {...register("designer_count")}
                  aria-invalid={!!errors.designer_count}
                />
                <FieldDescription>{t("designersHint")}</FieldDescription>
                <FieldErrorText message={errors.designer_count?.message} />
              </Field>
              <Field data-invalid={!!errors.phones}>
                <FieldLabel htmlFor="site-phones">{t("phones")}</FieldLabel>
                <Textarea
                  id="site-phones"
                  rows={4}
                  className="tabular-nums"
                  {...register("phones")}
                  aria-invalid={!!errors.phones}
                />
                <FieldDescription>{t("phonesHint")}</FieldDescription>
                <FieldErrorText message={errors.phones?.message} />
              </Field>
              <Field data-invalid={!!errors.whatsapp}>
                <FieldLabel htmlFor="site-whatsapp">{t("whatsapp")}</FieldLabel>
                <Input
                  id="site-whatsapp"
                  type="tel"
                  className="tabular-nums"
                  {...register("whatsapp")}
                  aria-invalid={!!errors.whatsapp}
                />
                <FieldDescription>{t("whatsappHint")}</FieldDescription>
                <FieldErrorText message={errors.whatsapp?.message} />
              </Field>
            </FieldGroup>
            <p className="text-muted-foreground text-sm">{t("addressHint")}</p>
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
    </div>
  );
}
