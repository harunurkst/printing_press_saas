import Contact from "@/features/landing/components/Contact";
import { initLocale } from "@/i18n/static";

export default async function ContactPage({ params }: PageProps<"/[locale]/contact">) {
  await initLocale(params);
  return <Contact />;
}
