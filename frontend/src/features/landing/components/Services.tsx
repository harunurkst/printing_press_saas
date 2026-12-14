import { BookOpen, FileText, Layers, Package, Printer, Ruler } from "lucide-react";
import { useTranslations } from "next-intl";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const SERVICES = [
  { key: "offset", icon: Printer },
  { key: "digital", icon: Layers },
  { key: "largeFormat", icon: Ruler },
  { key: "packaging", icon: Package },
  { key: "stationery", icon: FileText },
  { key: "binding", icon: BookOpen },
] as const;

export default function Services() {
  const t = useTranslations("landing.services");

  return (
    <section id="services" className="bg-muted/40 scroll-mt-16 border-y">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <div className="max-w-2xl">
          <h2 className="font-heading text-3xl tracking-tight">{t("title")}</h2>
          <p className="text-muted-foreground mt-3">{t("subtitle")}</p>
        </div>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map(({ key, icon: Icon }) => (
            <Card key={key}>
              <CardHeader>
                <span className="bg-secondary text-secondary-foreground mb-2 flex size-10 items-center justify-center rounded-xl">
                  <Icon className="size-5" />
                </span>
                <CardTitle>{t(`items.${key}.title`)}</CardTitle>
                <CardDescription>{t(`items.${key}.description`)}</CardDescription>
              </CardHeader>
            </Card>
          ))}
        </div>
      </div>
    </section>
  );
}
