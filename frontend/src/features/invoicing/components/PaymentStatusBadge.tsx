import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { PaymentStatus } from "../types";

const STYLES: Record<PaymentStatus, string> = {
  paid: "bg-success-subtle text-success",
  partial: "bg-warning-subtle text-warning",
  unpaid: "bg-error-subtle text-error",
  cancelled: "bg-muted text-muted-foreground line-through",
};

export default function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const t = useTranslations("invoicing.paymentStatus");
  return <Badge className={cn("border-transparent", STYLES[status])}>{t(status)}</Badge>;
}
