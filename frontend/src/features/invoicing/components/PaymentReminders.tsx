"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import PhoneLink from "@/components/common/PhoneLink";
import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "@/i18n/navigation";
import { todayInDhaka, useDateFormat } from "@/lib/dates";

import { useReminders } from "../hooks/queries";
import { customerHref, invoiceHref } from "../links";

import OrderStatusBadge from "./OrderStatusBadge";

function ReminderTable({ noDate }: { noDate: boolean }) {
  const t = useTranslations("invoicing.reminders");
  const { formatDate } = useDateFormat();
  const [page, setPage] = useState(1);
  const query = useReminders(noDate, page);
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
            <TableHead>{t("latestMemo")}</TableHead>
            <TableHead>{t("date")}</TableHead>
            <TableHead>{t("orderStatus")}</TableHead>
            <TableHead className="text-right">{t("due")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {query.data.results.map((r) => {
            const date = r.payment_due_date;
            const overdue = date !== null && date < today;
            return (
              <TableRow
                key={r.id}
                className={
                  overdue
                    ? "bg-row-overdue hover:bg-row-overdue [&>td:first-child]:border-l-error [&>td:first-child]:border-l-4"
                    : undefined
                }
              >
                <TableCell>
                  <Link href={customerHref(r.customer_id)} className="font-medium underline">
                    {r.customer_name}
                  </Link>
                </TableCell>
                <TableCell>
                  <PhoneLink mobile={r.customer_mobile} />
                </TableCell>
                <TableCell>
                  <Link href={invoiceHref(r.id)} className="tabular-nums underline">
                    #{r.memo_no}
                  </Link>
                </TableCell>
                <TableCell className={date && date <= today ? "text-error font-medium" : undefined}>
                  {date ? formatDate(date) : "—"}
                  {overdue && ` · ${t("overdue")}`}
                  {date === today && ` · ${t("today")}`}
                </TableCell>
                <TableCell>
                  <OrderStatusBadge status={r.order_status} />
                </TableCell>
                <TableCell className="text-right">
                  <Money value={r.customer_due} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <Pager page={page} count={query.data.count} onPageChange={setPage} />
    </>
  );
}

/** Customers to ask for money: one row each, dated by their latest unpaid memo. */
export default function PaymentReminders() {
  const t = useTranslations("invoicing.reminders");
  const dated = useReminders(false).data?.count ?? 0;
  const undated = useReminders(true).data?.count ?? 0;

  return (
    <Tabs defaultValue="dated">
      <Card className="gap-0 overflow-hidden py-0">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 border-b py-4">
          <div>
            <CardTitle className="text-base">{t("title")}</CardTitle>
            <CardDescription>{t("description")}</CardDescription>
          </div>
          <TabsList>
            <TabsTrigger value="dated">{t("dated", { count: dated })}</TabsTrigger>
            <TabsTrigger value="undated">{t("undated", { count: undated })}</TabsTrigger>
          </TabsList>
        </CardHeader>
        <CardContent className="p-0">
          <TabsContent value="dated">
            <ReminderTable noDate={false} />
          </TabsContent>
          <TabsContent value="undated">
            <ReminderTable noDate />
          </TabsContent>
        </CardContent>
      </Card>
    </Tabs>
  );
}
