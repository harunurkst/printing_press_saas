import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { TONE } from "@/lib/statusStyles";

import type { OrderStatus } from "../types";

const STYLES: Record<OrderStatus, string> = {
  pending: TONE.warning,
  working: TONE.info,
  ready: TONE.ready,
  delivered: TONE.success,
};

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("invoicing.orderStatus");
  return <Badge className={STYLES[status]}>{t(status)}</Badge>;
}
