import { useTranslations } from "next-intl";

import { Separator } from "@/components/ui/separator";
import AccountLink from "@/features/auth/components/AccountLink";
import { Link } from "@/i18n/navigation";
import { SITE_NAME } from "@/lib/constants";

import { NAV_LINKS } from "./nav-links";

export default function Footer() {
  const t = useTranslations("footer");
  const tNav = useTranslations("nav");

  return (
    <footer className="bg-muted/40 border-t">
      <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row">
          <div className="max-w-xs">
            <p className="font-heading text-lg">{SITE_NAME}</p>
            <p className="text-muted-foreground mt-2 text-sm">{t("tagline")}</p>
          </div>
          <nav aria-label={t("links")} className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
            {NAV_LINKS.map(({ key, href }) => (
              <Link key={key} href={href} className="text-muted-foreground hover:text-foreground">
                {tNav(key)}
              </Link>
            ))}
            <AccountLink className="text-muted-foreground hover:text-foreground" />
          </nav>
        </div>
        <Separator className="my-8" />
        <p className="text-muted-foreground text-sm">
          {t("copyright", { year: new Date().getFullYear(), name: SITE_NAME })}
        </p>
      </div>
    </footer>
  );
}
