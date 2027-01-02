import { cn } from "@/lib/utils";

import type { ShownSite } from "../useShownSite";

import SiteImage from "./SiteImage";

export default function Products({ site }: { site: ShownSite }) {
  const { text } = site;
  if (site.categories.length === 0) return null;

  return (
    <section
      id="products"
      className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 md:py-24"
    >
      <h2 className="font-heading font-normal [&:lang(bn)]:font-semibold">
        {text("landing.products.title")}
      </h2>
      <p className="text-muted-foreground mt-3">{text("landing.products.subtitle")}</p>

      {site.categories.map((category) => (
        <div key={category.key} className="mt-12 md:mt-16">
          <h3 className="border-b pb-3 text-lg">{category.name}</h3>
          <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-3 lg:grid-cols-4">
            {category.products.map((product) => (
              <li key={product.key} className="reveal-on-scroll">
                <figure className="group">
                  <div
                    className={cn(
                      "relative aspect-square overflow-hidden rounded-xl",
                      product.whiteBackground ? "bg-surface-base" : "bg-muted",
                    )}
                  >
                    {/* The caption already names the picture. */}
                    <SiteImage item={product} />
                  </div>
                  <figcaption className="mt-3 text-sm">{product.name}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
