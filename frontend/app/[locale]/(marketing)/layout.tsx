import Footer from "@/components/layout/Footer";
import Header from "@/components/layout/Header";
import { initLocale } from "@/i18n/static";

export default async function MarketingLayout({ children, params }: LayoutProps<"/[locale]">) {
  // Header/Footer are server components using translations; a static export renders this
  // layout separately from its pages, so it must register the locale itself.
  await initLocale(params);
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
