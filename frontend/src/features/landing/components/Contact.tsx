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

      <div className="mt-8 flex flex-wrap justify-center gap-3">
        {CONTACT.phones.map((phone) => (
          <Button key={phone} size="lg" variant="outline" asChild>
            <a href={`tel:${phone}`} className="tabular-nums">
              <Phone data-icon="inline-start" />
              {phone}
            </a>
          </Button>
        ))}
        {CONTACT.whatsapp && (
          <Button size="lg" asChild>
            {/* wa.me wants the country code and digits only. */}
            <a href={`https://wa.me/88${CONTACT.whatsapp}`} target="_blank" rel="noreferrer">
              <MessageCircle data-icon="inline-start" />
              {t("whatsapp")}
            </a>
          </Button>
        )}
      </div>
      <p className="mt-6 flex items-center justify-center gap-2 text-sm">
        <MapPin aria-hidden className="size-4 shrink-0" />
        {t("address")}
      </p>
    </section>
  );
}
