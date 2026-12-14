import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { SITE_NAME } from "@/lib/constants";

import MobileNav from "./MobileNav";
import { NAV_LINKS } from "./nav-links";

export default function Header() {
  const t = useTranslations("nav");

  return (
    <header className="bg-background/90 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2 font-medium">
          <span className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-lg">
            <Printer className="size-4" />
          </span>
          <span className="font-heading text-lg">{SITE_NAME}</span>
        </Link>

        <nav aria-label={t("main")} className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map(({ key, href }) => (
            <Button key={key} variant="ghost" asChild>
              <Link href={href}>{t(key)}</Link>
            </Button>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <Button variant="ghost" className="hidden sm:inline-flex" asChild>
            <Link href="/login">{t("signIn")}</Link>
          </Button>
          <Button variant="outline" className="hidden sm:inline-flex" asChild>
            <Link href="/dashboard">{t("dashboard")}</Link>
          </Button>
          <Button className="hidden sm:inline-flex" asChild>
            <Link href="/contact">{t("getQuote")}</Link>
          </Button>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
