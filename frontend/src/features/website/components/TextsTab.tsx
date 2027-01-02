"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import FormAlert from "@/components/forms/FormAlert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerErrors } from "@/hooks/useServerErrors";

import { useWebsiteMutation } from "../hooks/queries";
import * as api from "../services/websiteService";
import { builtinText, TEXT_FIELDS, TEXT_GROUPS } from "../texts";
import type { Language, SiteTexts } from "../types";

const LANGUAGES: readonly Language[] = ["en", "bn"];
const MAX_LENGTH = 500; // as the backend

// Form field names are `en.<id>` / `bn.<id>`: message keys have dots, which the form would
// read as nesting.
type Values = Record<Language, Record<string, string>>;

function toValues(texts: SiteTexts): Values {
  const values: Values = { en: {}, bn: {} };
  for (const language of LANGUAGES) {
    for (const field of TEXT_FIELDS)
      values[language][field.id] = texts[language]?.[field.key] ?? "";
  }
  return values;
}

function toTexts(values: Values): SiteTexts {
  const texts: SiteTexts = { en: {}, bn: {} };
  for (const language of LANGUAGES) {
    for (const field of TEXT_FIELDS) texts[language]![field.key] = values[language][field.id] ?? "";
  }
  return texts;
}

/** Every rewordable text, in English and Bangla. An empty box uses the built-in wording. */
export default function TextsTab({ texts }: { texts: SiteTexts }) {
  const t = useTranslations("website.texts");
  const save = useWebsiteMutation(api.updateWebsite);
  const { register, handleSubmit, reset, formState } = useForm<Values>({
    defaultValues: toValues(texts),
  });
  const serverErrors = useServerErrors();

  async function onSubmit(values: Values) {
    serverErrors.clear();
    try {
      const saved = await save.mutateAsync({ texts: toTexts(values) });
      reset(toValues(saved.texts));
      toast.success(t("saved"));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="space-y-4">
      <p className="text-muted-foreground text-sm">{t("hint")}</p>
      {TEXT_GROUPS.map((group) => (
        <Card key={group.id}>
          <CardHeader>
            <CardTitle className="text-base">{t(`groups.${group.id}`)}</CardTitle>
            {group.id === "services" && <CardDescription>{t("countHint")}</CardDescription>}
          </CardHeader>
          <CardContent className="space-y-5">
            {group.fields.map((field) => (
              <fieldset key={field.id} className="grid gap-3 md:grid-cols-2">
                <legend className="mb-2 text-sm font-medium">{t(`fields.${field.id}`)}</legend>
                {LANGUAGES.map((language) => {
                  const id = `text-${language}-${field.id}`;
                  const Box = field.long ? Textarea : Input;
                  return (
                    <Field key={language}>
                      <FieldLabel
                        htmlFor={id}
                        className="text-muted-foreground text-xs font-normal"
                      >
                        {t(`language.${language}`)}
                      </FieldLabel>
                      <Box
                        id={id}
                        lang={language}
                        maxLength={MAX_LENGTH}
                        placeholder={builtinText(language, field.key)}
                        {...register(`${language}.${field.id}`)}
                      />
                    </Field>
                  );
                })}
              </fieldset>
            ))}
          </CardContent>
        </Card>
      ))}
      <FormAlert messages={serverErrors.messages} />
      <div className="bg-background/90 sticky bottom-0 flex justify-end gap-2 border-t py-3 backdrop-blur">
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
  );
}
