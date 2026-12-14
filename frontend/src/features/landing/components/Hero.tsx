import { ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

const SWATCHES = ["bg-chart-1", "bg-chart-2", "bg-chart-3", "bg-chart-4", "bg-chart-5"] as const;

// Decorative "proof sheet": colour swatches + registration mark, built only from theme tokens.
function ProofSheet() {
  return (
    <div aria-hidden className="relative mx-auto w-full max-w-md">
      <div className="bg-muted absolute inset-0 translate-x-3 translate-y-3 rounded-2xl border" />
      <div className="bg-card relative rounded-2xl border p-6">
        <div className="flex items-center justify-between">
          <div className="flex flex-col gap-2">
            <div className="bg-foreground/80 h-2.5 w-28 rounded-full" />
            <div className="bg-muted-foreground/40 h-2 w-20 rounded-full" />
          </div>
          <svg viewBox="0 0 32 32" className="text-muted-foreground size-8" fill="none">
            <circle cx="16" cy="16" r="8" stroke="currentColor" strokeWidth="1.5" />
            <path d="M16 2v28M2 16h28" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </div>

        <div className="mt-6 grid grid-cols-5 gap-2">
          {SWATCHES.map((swatch) => (
            <div key={swatch} className={`${swatch} h-28 rounded-lg`} />
          ))}
        </div>

        <div className="mt-6 flex flex-col gap-2">
          <div className="bg-muted-foreground/30 h-2 w-full rounded-full" />
          <div className="bg-muted-foreground/30 h-2 w-11/12 rounded-full" />
          <div className="bg-muted-foreground/30 h-2 w-8/12 rounded-full" />
        </div>
      </div>
    </div>
  );
}

export default function Hero() {
  const t = useTranslations("landing.hero");

  return (
    <section className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:py-24 lg:grid-cols-2">
      <div>
        <Badge variant="secondary">{t("eyebrow")}</Badge>
        <h1 className="font-heading mt-5 text-4xl leading-tight tracking-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="text-muted-foreground mt-5 max-w-xl text-lg">{t("subtitle")}</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Button size="lg" asChild>
            <Link href="/contact">
              {t("primaryCta")}
              <ArrowRight data-icon="inline-end" />
            </Link>
          </Button>
          <Button size="lg" variant="outline" asChild>
            <Link href="/#services">{t("secondaryCta")}</Link>
          </Button>
        </div>
      </div>
      <ProofSheet />
    </section>
  );
}
