"use client";

import { FilePlus2, FileQuestion, Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import PhoneLink from "@/components/common/PhoneLink";
import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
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
import Can from "@/features/rbac/components/Can";
import { Link, useRouter } from "@/i18n/navigation";
import { useDateFormat } from "@/lib/dates";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { invoiceHref } from "@/features/invoicing/links";
import { moneySign } from "@/lib/money";

import { useCustomer, useInvoices } from "../hooks/queries";
import { useIdParam } from "../hooks/useIdParam";

import CustomerEditDialog from "./CustomerEditDialog";
import OrderStatusBadge from "./OrderStatusBadge";
import PaymentStatusBadge from "./PaymentStatusBadge";

export default function CustomerDetailView() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.customers");
  const tList = useTranslations("invoicing.list");
  const router = useRouter();
  const id = useIdParam();
  const customer = useCustomer(id);
  const [page, setPage] = useState(1);
  // Only this customer's memos: without a valid customer there is nothing to list.
  const invoices = useInvoices({ customer: id ?? undefined, page }, customer.isSuccess);
  const [editing, setEditing] = useState(false);

  if (id === null || customer.error?.statusCode === 404) {
    return <EmptyState icon={FileQuestion} title={t("notFound")} />;
  }
  if (customer.isPending) return <TableSkeleton />;
  if (customer.isError)
    return <ErrorState error={customer.error} onRetry={() => void customer.refetch()} />;

  const c = customer.data;
  return (
    <>
      <PageHeader
        title={c.name}
        description={
          <>
            <PhoneLink mobile={c.mobile} />
            {c.address && ` · ${c.address}`}
          </>
        }
        actions={
          <>
            <Can permission={PERMISSIONS.CUSTOMER_EDIT}>
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil />
                {t("edit")}
              </Button>
            </Can>
          </>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader>
            <CardDescription>{t("totalDue")}</CardDescription>
            <CardTitle className="font-heading text-3xl">
              <Money
                value={c.total_due}
                className={moneySign(c.total_due) > 0 ? "text-error" : undefined}
              />
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Can permission={PERMISSIONS.INVOICE_VIEW}>
        <Card className="gap-0 overflow-hidden py-0">
          <CardHeader className="flex flex-row items-center justify-between border-b py-4">
            <CardTitle className="text-base">{t("memos")}</CardTitle>
            <Can permission={PERMISSIONS.INVOICE_CREATE}>
              <Button size="sm" variant="outline" asChild>
                <Link href="/dashboard/invoices/new">
                  <FilePlus2 />
                  {tList("new")}
                </Link>
              </Button>
            </Can>
          </CardHeader>
          <CardContent className="p-0">
            {invoices.isPending && <TableSkeleton rows={3} />}
            {invoices.isError && (
              <ErrorState error={invoices.error} onRetry={() => void invoices.refetch()} />
            )}
            {invoices.data?.results.length === 0 && <EmptyState title={tList("empty")} />}
            {invoices.data && invoices.data.results.length > 0 && (
              <>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{tList("memo")}</TableHead>
                      <TableHead>{tList("date")}</TableHead>
                      <TableHead>{tList("section")}</TableHead>
                      <TableHead className="text-right">{tList("total")}</TableHead>
                      <TableHead className="text-right">{tList("due")}</TableHead>
                      <TableHead>{tList("status")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {invoices.data.results.map((inv) => (
                      <TableRow
                        key={inv.id}
                        className="cursor-pointer"
                        onClick={() => router.push(invoiceHref(inv.id))}
                      >
                        <TableCell className="font-medium tabular-nums">#{inv.memo_no}</TableCell>
                        <TableCell>{formatDate(inv.date)}</TableCell>
                        <TableCell>{inv.sections.join(", ")}</TableCell>
                        <TableCell className="text-right">
                          <Money value={inv.total} />
                        </TableCell>
                        <TableCell className="text-right">
                          <Money value={inv.due} />
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1">
                            <PaymentStatusBadge status={inv.payment_status} />
                            <OrderStatusBadge status={inv.order_status} />
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
                <Pager page={page} count={invoices.data.count} onPageChange={setPage} />
              </>
            )}
          </CardContent>
        </Card>
      </Can>

      <CustomerEditDialog customer={c} open={editing} onOpenChange={setEditing} />
    </>
  );
}
