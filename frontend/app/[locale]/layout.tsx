import type { Metadata } from "next";
import { DM_Sans, DM_Serif_Display, Hind_Siliguri } from "next/font/google";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { setRequestLocale } from "next-intl/server";

import "../globals.css";
import { Toaster } from "@/components/ui/sonner";
import { routing } from "@/i18n/routing";
import { SITE_DESCRIPTION, SITE_NAME } from "@/lib/constants";
import { cn } from "@/lib/utils";
import AppProvider from "@/providers";
import IntlProvider from "@/providers/IntlProvider";

// next/font downloads the fonts at build time and serves them from the app itself,
// so printing and the UI work without reaching Google.
const sans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "700"],
});
const dmSerif = DM_Serif_Display({
  subsets: ["latin"],
  variable: "--font-dm-serif",
  weight: ["400"],
});
// Bangla letters (DM fonts are Latin-only). Browsers pick it per character, so English stays in
// DM Sans; globals.css puts it second in every font stack. Bundled, so printing works offline.
const bengali = Hind_Siliguri({
  subsets: ["bengali"],
  variable: "--font-bengali",
  weight: ["400", "500", "600", "700"],
  // Not preloaded: the browser fetches it only when a page shows Bangla text (unicode-range).
  preload: false,
});

export const metadata: Metadata = {
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
};

export const dynamicParams = false;

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    <html
      lang={locale}
      className={cn("h-full antialiased", dmSerif.variable, sans.variable, bengali.variable)}
    >
      <body className="min-h-full">
        <IntlProvider>
          <AppProvider>{children}</AppProvider>
          <Toaster richColors position="top-right" />
        </IntlProvider>
      </body>
    </html>
  );
}
