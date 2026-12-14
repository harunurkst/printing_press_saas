import { getTranslations, setRequestLocale } from "next-intl/server";

type LocaleParams = Promise<{ locale: string }>;

/**
 * Every server page/layout of a static export must register its locale before rendering
 * translations (next-intl cannot read it from a request). Call this first in each page.
 */
export async function initLocale(params: LocaleParams): Promise<string> {
  const { locale } = await params;
  setRequestLocale(locale);
  return locale;
}

/** `generateMetadata` helper: the page title from `dashboard.nav.items.<key>` (or any key). */
export async function titleFrom(
  params: LocaleParams,
  namespace: string,
  key: string,
): Promise<{ title: string }> {
  const locale = await initLocale(params);
  const t = await getTranslations({ locale, namespace });
  return { title: t(key) };
}
