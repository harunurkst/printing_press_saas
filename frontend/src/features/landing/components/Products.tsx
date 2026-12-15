import { Lightbulb } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { cn } from "@/lib/utils";

import { CATEGORIES } from "../content";

export default function Products() {
  const t = useTranslations("landing");

  return (
    <section
      id="products"
      className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 md:py-24"
    >
      <h2 className="font-heading font-normal [&:lang(bn)]:font-semibold">{t("products.title")}</h2>
      <p className="text-muted-foreground mt-3">{t("products.subtitle")}</p>

      {CATEGORIES.map((category) => (
        <div key={category.key} className="mt-12 md:mt-16">
          <h3 className="border-b pb-3 text-lg">{t(`categories.${category.key}`)}</h3>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {category.products.map((product) => (
              <li key={product.key} className="reveal-on-scroll">
                <figure className="group">
                  <div
                    className={cn(
                      "relative aspect-square overflow-hidden rounded-xl",
                      "onWhite" in product ? "bg-surface-base" : "bg-muted",
                    )}
                  >
                    {"image" in product ? (
                      <Image
                        src={product.image}
                        // The caption already names the picture.
                        alt=""
                        fill
                        className={cn(
                          "motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105",
                          "contain" in product ? "object-contain p-2" : "object-cover",
                        )}
                      />
                    ) : (
                      // No photo of this one yet.
                      <div className="flex h-full items-center justify-center">
                        <Lightbulb aria-hidden className="text-muted-foreground size-10" />
                      </div>
                    )}
                  </div>
                  <figcaption className="mt-3 text-sm">{t(`items.${product.key}`)}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
