import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import LandingPage from "@/features/landing/components/LandingPage";
import { initLocale } from "@/i18n/static";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = await initLocale(params);
  const t = await getTranslations({ locale, namespace: "landing.meta" });
  return { description: t("description") };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  await initLocale(params);
  return <LandingPage />;
}
