import { ChevronRight } from "lucide-react";

import Money from "@/components/common/Money";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Link } from "@/i18n/navigation";
import { moneySign } from "@/lib/money";
import { cn } from "@/lib/utils";

/** One headline figure. `signed` colors it green when positive, red when negative.
 *  With `href` the whole card opens the rows behind the figure. */
export default function KpiCard({
  label,
  value,
  hint,
  signed = false,
  href,
}: {
  label: string;
  value: string;
  hint?: string;
  signed?: boolean;
  href?: string;
}) {
  const sign = signed ? moneySign(value) : 0;
  const card = (
    <Card className={cn(href && "group-hover:border-primary h-full transition-colors")}>
      <CardHeader>
        <CardDescription className="flex items-center justify-between gap-2">
          {label}
          {href && <ChevronRight aria-hidden className="size-4" />}
        </CardDescription>
        <CardTitle className="font-heading text-2xl">
          <Money
            value={value}
            className={cn(sign > 0 && "text-success", sign < 0 && "text-error")}
          />
        </CardTitle>
        {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
      </CardHeader>
    </Card>
  );
  if (!href) return card;
  return (
    <Link
      href={href}
      className="group focus-visible:ring-ring rounded-xl focus-visible:ring-2 focus-visible:outline-none"
    >
      {card}
    </Link>
  );
}
