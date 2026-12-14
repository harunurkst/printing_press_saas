import { getTranslations } from "next-intl/server";

import { initLocale } from "@/i18n/static";

export default async function AboutPage({ params }: PageProps<"/[locale]/about">) {
  const locale = await initLocale(params);
  const t = await getTranslations({ locale, namespace: "nav" });
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1>{t("about")}</h1>
    </div>
  );
}
