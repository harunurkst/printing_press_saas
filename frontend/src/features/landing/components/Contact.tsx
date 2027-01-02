"use client";

import { MapPin, MessageCircle, Phone } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { useShownSite, type ShownSite } from "../useShownSite";

/** The contact section. Without `site` (the /contact page) it loads the site itself. */
export default function Contact({ site: given }: { site?: ShownSite }) {
  const t = useTranslations("landing.contact");
  const loaded = useShownSite();
  const site = given ?? loaded.site;
  const { text } = site;
  const address = text("landing.contact.address");

  return (
    <section
      id="contact"
      className={cn(
        "mx-auto w-full max-w-3xl scroll-mt-16 px-4 py-20 text-center sm:px-6 md:py-28",
        !given && loaded.pending && "opacity-0",
      )}
    >
      <h2 className="font-heading font-normal text-balance [&:lang(bn)]:font-semibold">
        {text("landing.contact.title")}
      </h2>
      <p className="text-muted-foreground mx-auto mt-4 max-w-xl">
        {text("landing.contact.subtitle")}
      </p>

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {site.phones.map((phone) => (
          <Button key={phone} size="lg" variant="outline" asChild>
            {/* tel: links want the digits only. */}
            <a href={`tel:${phone.replace(/[^\d+]/g, "")}`} className="tabular-nums">
              <Phone data-icon="inline-start" />
              {phone}
            </a>
          </Button>
        ))}
        {site.whatsapp && (
          <Button size="lg" asChild>
            {/* wa.me wants the country code and digits only. */}
            <a href={`https://wa.me/88${site.whatsapp}`} target="_blank" rel="noreferrer">
              <MessageCircle data-icon="inline-start" />
              {t("whatsapp")}
            </a>
          </Button>
        )}
      </div>
      {address && (
        <p className="mt-6 flex items-center justify-center gap-2 text-sm">
          <MapPin aria-hidden className="size-4 shrink-0" />
          {address}
        </p>
      )}
    </section>
  );
}
