"use client";

import { ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import PhoneLink from "@/components/common/PhoneLink";
import Pager from "@/components/common/Pager";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Link } from "@/i18n/navigation";
import { todayInDhaka, useDateFormat } from "@/lib/dates";

import { useDeliveries } from "../hooks/queries";
import { customerHref, deliveriesHref, invoiceHref } from "../links";
import type { DeliveryFilters } from "../types";

import OrderStatusBadge from "./OrderStatusBadge";

const OVERDUE_ROW =
  "bg-row-overdue hover:bg-row-overdue [&>td:first-child]:border-l-error [&>td:first-child]:border-l-4";

/** Jobs promised for delivery, earliest first; overdue ones not yet delivered stand out. */
export function DeliveryTable({
  filters,
  onPageChange,
}: {
  filters: DeliveryFilters;
  onPageChange: (page: number) => void;
}) {
  const t = useTranslations("invoicing.deliveries");
  const { formatDate } = useDateFormat();
  const query = useDeliveries(filters);
  const today = todayInDhaka();

  if (query.isPending) return <TableSkeleton rows={2} />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data.results.length === 0) {
    return <p className="text-muted-foreground p-6 text-center text-sm">{t("empty")}</p>;
  }

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("customer")}</TableHead>
            <TableHead>{t("mobile")}</TableHead>
            <TableHead>{t("memo")}</TableHead>
            <TableHead>{t("memoDate")}</TableHead>
            <TableHead>{t("deliveryDate")}</TableHead>
            <TableHead>{t("orderStatus")}</TableHead>
            <TableHead>{t("assignedTo")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {query.data.results.map((d) => {
            const open = d.order_status !== "delivered";
            const overdue = open && d.delivery_date < today;
            const due = open && d.delivery_date <= today;
            return (
              <TableRow key={d.id} className={overdue ? OVERDUE_ROW : undefined}>
                <TableCell>
                  <Link href={customerHref(d.customer_id)} className="font-medium underline">
                    {d.customer_name}
                  </Link>
                </TableCell>
                <TableCell>
                  <PhoneLink mobile={d.customer_mobile} />
                </TableCell>
                <TableCell>
                  <Link href={invoiceHref(d.id)} className="tabular-nums underline">
                    #{d.memo_no}
                  </Link>
                </TableCell>
                <TableCell>{formatDate(d.date)}</TableCell>
                <TableCell className={due ? "text-error font-medium" : undefined}>
                  {formatDate(d.delivery_date)}
                  {overdue && ` · ${t("overdue")}`}
                  {open && d.delivery_date === today && ` · ${t("today")}`}
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={d.order_status} />
                </TableCell>
                <TableCell>{d.assigned_to || "—"}</TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Pager page={filters.page ?? 1} count={query.data.count} onPageChange={onPageChange} />
    </>
  );
}

/** Dashboard card: deliveries overdue or due within 3 days, with a link to all of them. */
export default function DeliveryReminders() {
  const t = useTranslations("invoicing.deliveries");
  const [page, setPage] = useState(1);

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b py-4">
        <div>
          <CardTitle className="text-base">{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </div>
        <Button variant="outline" size="sm" asChild>
          <Link href={deliveriesHref}>
            {t("seeAll")}
            <ChevronRight />
          </Link>
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        <DeliveryTable filters={{ page }} onPageChange={setPage} />
      </CardContent>
    </Card>
  );
}
