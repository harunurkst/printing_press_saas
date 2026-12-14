import { useTranslations } from "next-intl";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

import type { OrderStatus } from "../types";

const STYLES: Record<OrderStatus, string> = {
  pending: "bg-muted text-muted-foreground",
  working: "bg-info-subtle text-info",
  ready: "bg-warning-subtle text-warning",
  delivered: "bg-success-subtle text-success",
};

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const t = useTranslations("invoicing.orderStatus");
  return <Badge className={cn("border-transparent", STYLES[status])}>{t(status)}</Badge>;
}
