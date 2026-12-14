import { formatMoney } from "@/lib/money";
import { cn } from "@/lib/utils";

/** A formatted taka amount. Tabular digits so columns of numbers line up. */
export default function Money({
  value,
  className,
}: {
  value: string | bigint;
  className?: string;
}) {
  return (
    <span className={cn("tabular-nums whitespace-nowrap", className)}>{formatMoney(value)}</span>
  );
}
