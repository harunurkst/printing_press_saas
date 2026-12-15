import { ArrowRight } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

import { DESIGNER_COUNT, FINISHING_SERVICES, HERO_IMAGES, PRINTING_SERVICES } from "../content";

const FACTS = [
  { key: "designers", count: DESIGNER_COUNT },
  { key: "printing", count: PRINTING_SERVICES.length },
  { key: "finishing", count: FINISHING_SERVICES.length },
] as const;

export default function Hero() {
  const t = useTranslations("landing");

  return (
    <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className="grid items-center gap-12 py-16 md:py-24 lg:grid-cols-2">
        <div>
          <p className="text-muted-foreground text-sm">{t("hero.eyebrow")}</p>
          <h1 className="font-heading mt-4 text-3xl leading-tight font-normal text-balance sm:text-4xl [&:lang(bn)]:font-semibold">
            {t("hero.title")}
          </h1>
          <p className="text-muted-foreground mt-6 max-w-md text-lg">{t("hero.subtitle")}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/#contact">
                {t("hero.primaryCta")}
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <Link href="/#products">{t("hero.secondaryCta")}</Link>
            </Button>
          </div>
        </div>

        <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 grid grid-cols-3 gap-3">
          <div className="group relative col-span-2 row-span-2 overflow-hidden rounded-2xl">
            <Image
              src={HERO_IMAGES.main.image}
              alt={t(`items.${HERO_IMAGES.main.key}`)}
              fill
              loading="eager"
              fetchPriority="high"
              className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
            />
          </div>
          {HERO_IMAGES.side.map(({ key, image }) => (
            <div key={key} className="group relative aspect-square overflow-hidden rounded-2xl">
              <Image
                src={image}
                alt={t(`items.${key}`)}
                fill
                loading="eager"
                className="object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105"
              />
            </div>
          ))}
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-4 border-y py-8">
        {FACTS.map(({ key, count }) => (
          <div key={key} className="flex flex-col-reverse items-center gap-1 text-center">
            <dt className="text-muted-foreground text-sm">{t(`facts.${key}`)}</dt>
            <dd className="font-heading text-3xl tabular-nums">{count}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
