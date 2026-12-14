import Money from "@/components/common/Money";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { moneySign } from "@/lib/money";
import { cn } from "@/lib/utils";

/** One headline figure. `signed` colors it green when positive, red when negative. */
export default function KpiCard({
  label,
  value,
  hint,
  signed = false,
}: {
  label: string;
  value: string;
  hint?: string;
  signed?: boolean;
}) {
  const sign = signed ? moneySign(value) : 0;
  return (
    <Card>
      <CardHeader>
        <CardDescription>{label}</CardDescription>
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
}
