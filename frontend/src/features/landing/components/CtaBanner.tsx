import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

export default function CtaBanner() {
  const t = useTranslations("landing.cta");

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-20">
      <div className="bg-primary text-primary-foreground flex flex-col items-start justify-between gap-6 rounded-3xl p-8 md:flex-row md:items-center md:p-12">
        <div className="max-w-xl">
          <h2 className="font-heading text-3xl tracking-tight">{t("title")}</h2>
          <p className="text-primary-foreground/80 mt-3">{t("subtitle")}</p>
        </div>
        <Button size="lg" variant="secondary" asChild>
          <Link href="/contact">
            {t("button")}
            <ArrowRight data-icon="inline-end" />
          </Link>
        </Button>
      </div>
    </section>
  );
}
