import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import Contact from "@/features/landing/components/Contact";
import Hero from "@/features/landing/components/Hero";
import Products from "@/features/landing/components/Products";
import Services from "@/features/landing/components/Services";
import { initLocale } from "@/i18n/static";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = await initLocale(params);
  const t = await getTranslations({ locale, namespace: "landing.meta" });
  return { description: t("description") };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  await initLocale(params);
  return (
    <>
      <Hero />
      <Products />
      <Services />
      <Contact />
    </>
  );
}
