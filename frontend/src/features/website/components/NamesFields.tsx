"use client";

import { useTranslations } from "next-intl";

import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";

import type { NamesInput } from "../types";

/** English and Bangla name inputs. English is required; a blank Bangla name shows the English. */
export default function NamesFields({
  idPrefix,
  value,
  onChange,
  autoFocus = false,
}: {
  idPrefix: string;
  value: NamesInput;
  onChange: (value: NamesInput) => void;
  autoFocus?: boolean;
}) {
  const t = useTranslations("website.names");
  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-en`}>{t("en")}</FieldLabel>
        <Input
          id={`${idPrefix}-en`}
          value={value.name_en}
          onChange={(e) => onChange({ ...value, name_en: e.target.value })}
          maxLength={200}
          required
          autoFocus={autoFocus}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={`${idPrefix}-bn`}>{t("bn")}</FieldLabel>
        <Input
          id={`${idPrefix}-bn`}
          lang="bn"
          value={value.name_bn}
          onChange={(e) => onChange({ ...value, name_bn: e.target.value })}
          maxLength={200}
          placeholder={value.name_en}
        />
      </Field>
    </>
  );
}
