import { PenTool, Printer, Scissors } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { DESIGNER_COUNT, FINISHING_SERVICES, MACHINES, PRINTING_SERVICES } from "../content";

const GROUPS = [
  { key: "printing", icon: Printer, services: PRINTING_SERVICES },
  { key: "finishing", icon: Scissors, services: FINISHING_SERVICES },
] as const;

export default function Services() {
  const t = useTranslations("landing");

  return (
    <section id="services" className="bg-muted/50 scroll-mt-16 border-y">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <h2 className="font-heading font-normal [&:lang(bn)]:font-semibold">
          {t("services.title")}
        </h2>
        <p className="text-muted-foreground mt-3">{t("services.subtitle")}</p>

        <div className="mt-12 grid gap-10 md:grid-cols-3">
          <div>
            <PenTool aria-hidden className="text-primary size-5" />
            <h3 className="mt-4 text-lg">{t("services.design.title")}</h3>
            <p className="text-muted-foreground mt-3 text-sm">
              {t("services.design.description", { count: DESIGNER_COUNT })}
            </p>
          </div>
          {GROUPS.map(({ key, icon: Icon, services }) => (
            <div key={key}>
              <Icon aria-hidden className="text-primary size-5" />
              <h3 className="mt-4 text-lg">{t(`services.${key}`)}</h3>
              <ul className="mt-3 divide-y text-sm">
                {services.map((service) => (
                  <li key={service} className="py-2">
                    {t(`services.items.${service}`)}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <ul className="mt-16 grid grid-cols-2 gap-4 lg:grid-cols-4">
          {MACHINES.map(({ key, image }) => (
            <li key={key} className="reveal-on-scroll">
              <figure className="group">
                {/* Product shots have white backgrounds, so the tile is the card colour's white. */}
                <div className="bg-surface-base relative aspect-[4/3] overflow-hidden rounded-xl">
                  <Image
                    src={image}
                    alt=""
                    fill
                    className={cn(
                      "motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105",
                      key === "paperCutting" ? "object-cover" : "object-contain p-3",
                    )}
                  />
                </div>
                <figcaption className="mt-3 text-sm">{t(`services.items.${key}`)}</figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
