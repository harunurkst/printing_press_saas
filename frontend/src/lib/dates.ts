import { useLocale } from "next-intl";
import { useMemo } from "react";

// Dates are plain "YYYY-MM-DD" strings, as the API sends them, and "today" is always the
// business day in Dhaka, matching the server's timezone.localdate().

const TIME_ZONE = "Asia/Dhaka";

const isoFormatter = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });

// Dates are shown as DD/MM/YYYY in every language. Only "am/pm" follows the UI language, and
// digits stay English ("-u-nu-latn"), matching what staff type and what's printed.
const INTL_LOCALE: Record<string, string> = { en: "en-GB", bn: "bn-BD-u-nu-latn" };
const timeFormatters = new Map<string, Intl.DateTimeFormat>();

function timeFormatter(locale: string) {
  let formatter = timeFormatters.get(locale);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(INTL_LOCALE[locale] ?? "en-GB", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: TIME_ZONE,
    });
    timeFormatters.set(locale, formatter);
  }
  return formatter;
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

/** The `days` days ending on `isoDate`: 7 days ending on the 26th start on the 20th. */
export function lastDays(isoDate: string, days: number): { from: string; to: string } {
  const start = new Date(Date.parse(`${isoDate}T00:00:00Z`) - (days - 1) * 86_400_000);
  return { from: start.toISOString().slice(0, 10), to: isoDate };
}

/** The day `days` after `isoDate` (negative = before): one day after 31 Dec is 1 Jan. */
export function addDays(isoDate: string, days: number): string {
  return new Date(Date.parse(`${isoDate}T00:00:00Z`) + days * 86_400_000)
    .toISOString()
    .slice(0, 10);
}

/** A real calendar day written "YYYY-MM-DD". */
export function isIsoDate(text: string): boolean {
  const time = /^\d{4}-\d{2}-\d{2}$/.test(text) ? Date.parse(`${text}T00:00:00Z`) : NaN;
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(text);
}

/** For filters: a half-typed date is not applied. */
export function isFilterDate(value: string): boolean {
  return value === "" || isIsoDate(value);
}

/** "2026-12-14" -> "14/12/2026". */
export function formatDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

/** What someone typed, day first ("14/12/2026", "4-1-2026", "14122026") -> ISO, else null. */
export function parseDate(text: string): string | null {
  const match = /^(?:(\d{1,2})([/.-])(\d{1,2})\2|(\d{2})(\d{2}))(\d{4})$/.exec(text.trim());
  if (!match) return null;
  // Groups of the alternative that didn't match are undefined, which the types don't say.
  const [, d1, , m1, d2, m2, year] = match as (string | undefined)[];
  const iso = `${year}-${(m1 ?? m2 ?? "").padStart(2, "0")}-${(d1 ?? d2 ?? "").padStart(2, "0")}`;
  return isIsoDate(iso) ? iso : null;
}

/** ISO timestamp -> "14/12/2026, 2:30 pm" in Dhaka time. */
export function formatDateTime(isoTimestamp: string, locale = "en"): string {
  const moment = new Date(isoTimestamp);
  return `${formatDate(todayInDhaka(moment))}, ${timeFormatter(locale).format(moment)}`;
}

/** The date formats in the current UI language, for components. */
export function useDateFormat() {
  const locale = useLocale();
  return useMemo(
    () => ({
      formatDate,
      formatDateTime: (isoTimestamp: string) => formatDateTime(isoTimestamp, locale),
    }),
    [locale],
  );
}
