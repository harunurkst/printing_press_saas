"use client";

import { useTranslations } from "next-intl";

import { FieldError } from "@/components/ui/field";

/**
 * Client schema messages are translation keys ("validation.amount", looked up under
 * `forms.`); server messages arrive as ready-to-show English text and are shown as-is.
 */
export default function FieldErrorText({ message }: { message?: string }) {
  const t = useTranslations("forms");
  if (!message) return null;
  return <FieldError>{t.has(message) ? t(message) : message}</FieldError>;
}
