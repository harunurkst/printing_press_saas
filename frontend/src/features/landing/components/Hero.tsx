import { ArrowRight } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

import type { ShownSite } from "../useShownSite";

import SiteImage from "./SiteImage";

const FACT_COLUMNS: Partial<Record<number, string>> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

export default function Hero({ site }: { site: ShownSite }) {
  const { text } = site;
  // `at(0)`: there may be no top photos at all.
  const main = site.hero.at(0);
  const side = site.hero.slice(1, 3);
  const facts = [
    { key: "designers", count: site.designerCount },
    { key: "printing", count: site.printing.length },
    { key: "finishing", count: site.finishing.length },
  ].filter(({ count }) => count > 0);

  return (
    <section className="mx-auto w-full max-w-6xl px-4 sm:px-6">
      <div className={cn("grid items-center gap-12 py-16 md:py-24", main && "lg:grid-cols-2")}>
        <div>
          <p className="text-muted-foreground text-sm">{text("landing.hero.eyebrow")}</p>
          <h1 className="font-heading mt-4 text-3xl leading-tight font-normal text-balance sm:text-4xl [&:lang(bn)]:font-semibold">
            {text("landing.hero.title")}
          </h1>
          <p className="text-muted-foreground mt-6 max-w-md text-lg">
            {text("landing.hero.subtitle")}
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button size="lg" asChild>
              <Link href="/#contact">
                {text("landing.hero.primaryCta")}
                <ArrowRight data-icon="inline-end" />
              </Link>
            </Button>
            <Button size="lg" variant="ghost" asChild>
              <Link href="/#products">{text("landing.hero.secondaryCta")}</Link>
            </Button>
          </div>
        </div>

        {main && (
          <div className="motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-700 grid grid-cols-3 gap-3">
            <div
              className={cn(
                "group relative col-span-2 row-span-2 overflow-hidden rounded-2xl",
                main.whiteBackground ? "bg-surface-base" : "bg-muted",
                // Without side photos the main one needs its own height.
                side.length === 0 && "col-span-3 aspect-[4/3]",
              )}
            >
              <SiteImage item={main} alt={main.name} eager />
            </div>
            {side.map((item) => (
              <div
                key={item.key}
                className={cn(
                  "group relative aspect-square overflow-hidden rounded-2xl",
                  item.whiteBackground ? "bg-surface-base" : "bg-muted",
                )}
              >
                <SiteImage item={item} alt={item.name} eager />
              </div>
            ))}
          </div>
        )}
      </div>

      {facts.length > 0 && (
        <dl className={cn("grid gap-4 border-y py-8", FACT_COLUMNS[facts.length])}>
          {facts.map(({ key, count }) => (
            <div key={key} className="flex flex-col-reverse items-center gap-1 text-center">
              <dt className="text-muted-foreground text-sm">{text(`landing.facts.${key}`)}</dt>
              <dd className="font-heading text-3xl tabular-nums">{count}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
