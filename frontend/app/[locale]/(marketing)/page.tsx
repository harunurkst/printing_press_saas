import { initLocale } from "@/i18n/static";
import CtaBanner from "@/features/landing/components/CtaBanner";
import Hero from "@/features/landing/components/Hero";
import Process from "@/features/landing/components/Process";
import Services from "@/features/landing/components/Services";
import WhyUs from "@/features/landing/components/WhyUs";

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  await initLocale(params);
  return (
    <>
      <Hero />
      <Services />
      <Process />
      <WhyUs />
      <CtaBanner />
    </>
  );
}
