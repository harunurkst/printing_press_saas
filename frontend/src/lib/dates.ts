import { useLocale } from "next-intl";
import { useMemo } from "react";

// Dates are plain "YYYY-MM-DD" strings, as the API sends them, and "today" is always the
// business day in Dhaka, matching the server's timezone.localdate().

const TIME_ZONE = "Asia/Dhaka";

const isoFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

// Dates read in the UI language (Bangla month names in "bn"), but digits stay English
// ("-u-nu-latn") in every language, matching what staff type and what's printed.
const INTL_LOCALE: Record<string, string> = { en: "en-GB", bn: "bn-BD-u-nu-latn" };
const formatterCache = new Map<
  string,
  { date: Intl.DateTimeFormat; dateTime: Intl.DateTimeFormat }
>();

function formattersFor(locale: string) {
  let formatters = formatterCache.get(locale);
  if (!formatters) {
    const intlLocale = INTL_LOCALE[locale] ?? "en-GB";
    const common = { day: "numeric", month: "short", year: "numeric" } as const;
    formatters = {
      date: new Intl.DateTimeFormat(intlLocale, { ...common, timeZone: "UTC" }),
      dateTime: new Intl.DateTimeFormat(intlLocale, {
        ...common,
        hour: "numeric",
        minute: "2-digit",
        timeZone: TIME_ZONE,
      }),
    };
    formatterCache.set(locale, formatters);
  }
  return formatters;
}

export function todayInDhaka(now: Date = new Date()): string {
  return isoFormatter.format(now);
}

export function monthRange(isoDate: string): { from: string; to: string } {
  const [year, month] = isoDate.split("-").map(Number) as [number, number];
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const mm = String(month).padStart(2, "0");
  return { from: `${year}-${mm}-01`, to: `${year}-${mm}-${String(lastDay).padStart(2, "0")}` };
}

/** "2026-12-14" -> "14 Dec 2026". */
export function formatDate(isoDate: string, locale = "en"): string {
  return formattersFor(locale).date.format(new Date(`${isoDate}T00:00:00Z`));
}

/** ISO timestamp -> "14 Dec 2026, 2:30 pm" in Dhaka time. */
export function formatDateTime(isoTimestamp: string, locale = "en"): string {
  return formattersFor(locale).dateTime.format(new Date(isoTimestamp));
}

/** formatDate/formatDateTime in the current UI language, for components. */
export function useDateFormat() {
  const locale = useLocale();
  return useMemo(
    () => ({
      formatDate: (isoDate: string) => formatDate(isoDate, locale),
      formatDateTime: (isoTimestamp: string) => formatDateTime(isoTimestamp, locale),
    }),
    [locale],
  );
}
