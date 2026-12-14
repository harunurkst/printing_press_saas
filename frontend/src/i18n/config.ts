// UI languages. Every key must exist in each messages/<locale>.json (tests/unit/messages.test.ts).
export const locales = ["en", "bn"] as const;
export type Locale = (typeof locales)[number];
export const defaultLocale: Locale = "en";

/** localStorage key for the language last chosen on this computer (opened by "/"). */
export const LOCALE_STORAGE_KEY = "locale";
