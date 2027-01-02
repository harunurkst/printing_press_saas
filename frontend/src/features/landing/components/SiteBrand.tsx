"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

import { useShownSite } from "../useShownSite";

/** Logo and name in the public header. */
export function SiteBrand() {
  const { site } = useShownSite();
  return (
    <>
      {site.logoUrl ? (
        // A press's own logo, any shape: fit it in the header's height. next/image needs a
        // known size, which an uploaded logo doesn't have.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={site.logoUrl} alt="" className="h-8 w-auto max-w-24 object-contain" />
      ) : (
        <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
          <Printer className="size-4" />
        </span>
      )}
      <span className="font-heading whitespace-nowrap sm:text-lg">{site.siteName}</span>
    </>
  );
}

/** Name and tagline in the public footer. */
export function FooterBrand() {
  const { site } = useShownSite();
  return (
    <>
      <p className="font-heading text-lg">{site.siteName}</p>
      <p className="text-muted-foreground mt-2 text-sm">{site.text("footer.tagline")}</p>
    </>
  );
}

export function FooterCopyright() {
  const t = useTranslations("footer");
  const { site } = useShownSite();
  return (
    <p className="text-muted-foreground text-sm">
      {t("copyright", { year: new Date().getFullYear(), name: site.siteName })}
    </p>
  );
}
