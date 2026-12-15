"use client";

import { Languages } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { LOCALE_STORAGE_KEY, locales } from "@/i18n/config";
import { usePathname, useRouter } from "@/i18n/navigation";

// Endonyms: each language is always shown in its own script.
const LOCALE_LABELS = { en: "English", bn: "বাংলা" } as const;

export default function LocaleSwitcher() {
  const t = useTranslations("common");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();

  const target = locale === "bn" ? "en" : "bn";
  // Hidden until a second locale is enabled in i18n/config.ts.
  if ((locales as readonly string[]).length < 2) return null;

  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={t("switchLanguage")}
      onClick={() => {
        try {
          localStorage.setItem(LOCALE_STORAGE_KEY, target);
        } catch {
          // Storage disabled: the choice just isn't remembered.
        }
        // Keep the query: detail pages need their `?id=`, lists their filters.
        router.replace(`${pathname}${window.location.search}`, { locale: target });
      }}
    >
      <Languages />
      {LOCALE_LABELS[target]}
    </Button>
  );
}
