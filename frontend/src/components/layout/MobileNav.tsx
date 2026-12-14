"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Link } from "@/i18n/navigation";
import { SITE_NAME } from "@/lib/constants";

import { NAV_LINKS } from "./nav-links";

export default function MobileNav() {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="md:hidden" aria-label={t("menu")}>
          <Menu />
        </Button>
      </SheetTrigger>
      <SheetContent side="right" className="p-6">
        <SheetTitle>{SITE_NAME}</SheetTitle>
        <SheetDescription className="sr-only">{t("main")}</SheetDescription>
        <nav aria-label={t("main")} className="mt-6 flex flex-col gap-1">
          {NAV_LINKS.map(({ key, href }) => (
            <Button key={key} variant="ghost" className="justify-start" asChild>
              <Link href={href} onClick={close}>
                {t(key)}
              </Link>
            </Button>
          ))}
        </nav>
        <div className="mt-6 flex flex-col gap-2">
          <Button variant="outline" asChild>
            <Link href="/dashboard" onClick={close}>
              {t("dashboard")}
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href="/login" onClick={close}>
              {t("signIn")}
            </Link>
          </Button>
          <Button asChild>
            <Link href="/contact" onClick={close}>
              {t("getQuote")}
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
