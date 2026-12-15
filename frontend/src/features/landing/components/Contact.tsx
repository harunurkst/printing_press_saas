import { MapPin, MessageCircle, Phone } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { CONTACT } from "@/lib/constants";

export default function Contact() {
  const t = useTranslations("landing.contact");

  return (
    <section
      id="contact"
      className="mx-auto w-full max-w-3xl scroll-mt-16 px-4 py-20 text-center sm:px-6 md:py-28"
    >
      <h2 className="font-heading font-normal text-balance [&:lang(bn)]:font-semibold">
        {t("title")}
      </h2>
      <p className="text-muted-foreground mx-auto mt-4 max-w-xl">{t("subtitle")}</p>

      {(CONTACT.phone || CONTACT.whatsapp) && (
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {CONTACT.phone && (
            <Button size="lg" asChild>
              <a href={`tel:${CONTACT.phone}`}>
                <Phone data-icon="inline-start" />
                {CONTACT.phone}
              </a>
            </Button>
          )}
          {CONTACT.whatsapp && (
            <Button size="lg" variant="outline" asChild>
              {/* wa.me wants the country code and digits only. */}
              <a href={`https://wa.me/88${CONTACT.whatsapp}`} target="_blank" rel="noreferrer">
                <MessageCircle data-icon="inline-start" />
                {t("whatsapp")}
              </a>
            </Button>
          )}
        </div>
      )}
      {CONTACT.address && (
        <p className="mt-6 flex items-center justify-center gap-2 text-sm">
          <MapPin aria-hidden className="size-4 shrink-0" />
          {CONTACT.address}
        </p>
      )}
    </section>
  );
}
