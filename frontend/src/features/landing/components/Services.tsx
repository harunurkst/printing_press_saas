import { PenTool, Printer, Scissors } from "lucide-react";

import { cn } from "@/lib/utils";

import type { ShownSite } from "../useShownSite";

import SiteImage from "./SiteImage";

export default function Services({ site }: { site: ShownSite }) {
  const { text } = site;
  const groups = [
    { key: "printing", icon: Printer, services: site.printing },
    { key: "finishing", icon: Scissors, services: site.finishing },
  ].filter(({ services }) => services.length > 0);

  return (
    <section id="services" className="bg-muted/50 scroll-mt-16 border-y">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-24">
        <h2 className="font-heading font-normal [&:lang(bn)]:font-semibold">
          {text("landing.services.title")}
        </h2>
        <p className="text-muted-foreground mt-3">{text("landing.services.subtitle")}</p>

        <div className="mt-12 grid gap-10 md:grid-cols-3">
          {site.designerCount > 0 && (
            <div>
              <PenTool aria-hidden className="text-primary size-5" />
              <h3 className="mt-4 text-lg">{text("landing.services.design.title")}</h3>
              <p className="text-muted-foreground mt-3 text-sm">
                {text("landing.services.design.description")}
              </p>
            </div>
          )}
          {groups.map(({ key, icon: Icon, services }) => (
            <div key={key}>
              <Icon aria-hidden className="text-primary size-5" />
              <h3 className="mt-4 text-lg">{text(`landing.services.${key}`)}</h3>
              <ul className="mt-3 divide-y text-sm">
                {services.map((service) => (
                  <li key={service.key} className="py-2">
                    {service.name}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {site.machines.length > 0 && (
          <ul className="mt-16 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {site.machines.map((machine) => (
              <li key={machine.key} className="reveal-on-scroll">
                <figure className="group">
                  <div
                    className={cn(
                      "relative aspect-[4/3] overflow-hidden rounded-xl",
                      machine.whiteBackground ? "bg-surface-base" : "bg-muted",
                    )}
                  >
                    <SiteImage item={machine} padding="p-3" />
                  </div>
                  <figcaption className="mt-3 text-sm">{machine.name}</figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
