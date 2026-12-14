import { useTranslations } from "next-intl";

const STEPS = ["upload", "proof", "print", "deliver"] as const;

export default function Process() {
  const t = useTranslations("landing.process");

  return (
    <section
      id="process"
      className="mx-auto w-full max-w-6xl scroll-mt-16 px-4 py-16 sm:px-6 md:py-20"
    >
      <div className="max-w-2xl">
        <h2 className="font-heading text-3xl tracking-tight">{t("title")}</h2>
        <p className="text-muted-foreground mt-3">{t("subtitle")}</p>
      </div>
      <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, index) => (
          <li key={step} className="border-t pt-5">
            <span className="text-muted-foreground text-sm tabular-nums">
              {String(index + 1).padStart(2, "0")}
            </span>
            <h3 className="mt-2 text-lg font-medium">{t(`steps.${step}.title`)}</h3>
            <p className="text-muted-foreground mt-2 text-sm">{t(`steps.${step}.description`)}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
