"use client";

import { useEffect } from "react";

import { defaultLocale, LOCALE_STORAGE_KEY, locales } from "@/i18n/config";

// "/" -> "/en/" or "/bn/": the language last used on this computer. A static export has no
// server to read a cookie, so this runs in the browser.
export default function RootPage() {
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(LOCALE_STORAGE_KEY);
    } catch {
      // storage unavailable: use the default
    }
    const locale = (locales as readonly string[]).includes(saved ?? "") ? saved : defaultLocale;
    window.location.replace(`/${locale}/`);
  }, []);
  return null;
}
