import { Clock, Receipt, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";

const POINTS = [
  { key: "quality", icon: ShieldCheck },
  { key: "pricing", icon: Receipt },
  { key: "turnaround", icon: Clock },
] as const;

export default function WhyUs() {
  const t = useTranslations("landing.why");

  return (
    <section className="bg-muted/40 border-y">
      <div className="mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 md:py-20">
        <h2 className="font-heading max-w-2xl text-3xl tracking-tight">{t("title")}</h2>
        <div className="mt-10 grid gap-8 md:grid-cols-3">
          {POINTS.map(({ key, icon: Icon }) => (
            <div key={key} className="flex gap-4">
              <span className="bg-primary text-primary-foreground flex size-10 shrink-0 items-center justify-center rounded-xl">
                <Icon className="size-5" />
              </span>
              <div>
                <h3 className="font-medium">{t(`points.${key}.title`)}</h3>
                <p className="text-muted-foreground mt-1 text-sm">
                  {t(`points.${key}.description`)}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
