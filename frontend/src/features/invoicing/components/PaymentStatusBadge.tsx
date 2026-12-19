import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { TONE } from "@/lib/statusStyles";

import type { PaymentStatus } from "../types";

const STYLES: Record<PaymentStatus, string> = {
  paid: TONE.success,
  partial: TONE.warning,
  unpaid: TONE.error,
  cancelled: `${TONE.neutral} line-through`,
};

export default function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const t = useTranslations("invoicing.paymentStatus");
  return <Badge className={STYLES[status]}>{t(status)}</Badge>;
}
