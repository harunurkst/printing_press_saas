"use client";

import { BarChart3, FilePlus2, ReceiptText, TrendingDown, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";

import Money from "@/components/common/Money";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import { isHidden } from "@/components/layout/dashboard-nav";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/features/auth/components/SessionContext";
import KpiCard from "@/features/finance/components/KpiCard";
import { useSummary } from "@/features/finance/hooks/queries";
import PaymentStatusBadge from "@/features/invoicing/components/PaymentStatusBadge";
import DeliveryReminders from "@/features/invoicing/components/DeliveryReminders";
import PaymentReminders from "@/features/invoicing/components/PaymentReminders";
import { useInvoices } from "@/features/invoicing/hooks/queries";
import Can from "@/features/rbac/components/Can";
import { useCan } from "@/features/rbac/hooks/useCan";
import { Link, useRouter } from "@/i18n/navigation";
import { monthRange, todayInDhaka, useDateFormat } from "@/lib/dates";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { invoiceHref } from "@/features/invoicing/links";

function FinanceKpis() {
  const t = useTranslations("dashboard.overview");
  const today = todayInDhaka();
  const month = monthRange(today);
  const day = useSummary(today, today);
  const mtd = useSummary(month.from, month.to);

  if (day.isPending || mtd.isPending) return <TableSkeleton rows={2} />;
  if (day.isError || mtd.isError) {
    return (
      <ErrorState
        error={day.error ?? mtd.error}
        onRetry={() => {
          void day.refetch();
          void mtd.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-muted-foreground mb-2 text-sm font-medium">{t("today")}</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label={t("sales")} value={day.data.sales} />
          <KpiCard label={t("collected")} value={day.data.collected} />
          <KpiCard label={t("expenses")} value={day.data.expenses} />
          <KpiCard label={t("netCash")} value={day.data.net_cash} signed />
        </div>
      </div>
      <div>
        <h3 className="text-muted-foreground mb-2 text-sm font-medium">{t("thisMonth")}</h3>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard label={t("sales")} value={mtd.data.sales} />
          <KpiCard label={t("expenses")} value={mtd.data.expenses} />
          <KpiCard label={t("profit")} value={mtd.data.profit} signed />
          <KpiCard label={t("outstandingDue")} value={mtd.data.outstanding_due} />
        </div>
      </div>
    </div>
  );
}

function RecentInvoices() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("dashboard.overview");
  const tList = useTranslations("invoicing.list");
  const router = useRouter();
  const query = useInvoices({ page: 1 });
  const rows = query.data?.results.slice(0, 8) ?? [];

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="flex flex-row items-center justify-between border-b py-4">
        <CardTitle className="text-base">{t("recentMemos")}</CardTitle>
        <Button variant="link" size="sm" asChild>
          <Link href="/dashboard/invoices">{t("viewAll")}</Link>
        </Button>
      </CardHeader>
      <CardContent className="p-0">
        {query.isPending && <TableSkeleton rows={4} />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data && rows.length === 0 && (
          <p className="text-muted-foreground p-6 text-center text-sm">{tList("empty")}</p>
        )}
        {rows.length > 0 && (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{tList("memo")}</TableHead>
                <TableHead>{tList("date")}</TableHead>
                <TableHead>{tList("customer")}</TableHead>
                <TableHead className="text-right">{tList("total")}</TableHead>
                <TableHead className="text-right">{tList("due")}</TableHead>
                <TableHead>{tList("status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((inv) => (
                <TableRow
                  key={inv.id}
                  className="cursor-pointer"
                  onClick={() => router.push(invoiceHref(inv.id))}
                >
                  <TableCell className="font-medium tabular-nums">#{inv.memo_no}</TableCell>
                  <TableCell>{formatDate(inv.date)}</TableCell>
                  <TableCell>{inv.customer_name}</TableCell>
                  <TableCell className="text-right">
                    <Money value={inv.total} />
                  </TableCell>
                  <TableCell className="text-right">
                    <Money value={inv.due} />
                  </TableCell>
                  <TableCell>
                    <PaymentStatusBadge status={inv.payment_status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardOverview() {
  const t = useTranslations("dashboard.overview");
  const { displayName } = useSession();
  const { can } = useCan();

  const actions = [
    {
      permission: PERMISSIONS.INVOICE_CREATE,
      href: "/dashboard/invoices/new",
      icon: FilePlus2,
      label: t("newMemo"),
      hint: "F2",
    },
    {
      permission: PERMISSIONS.INVOICE_VIEW,
      href: "/dashboard/invoices?due=true",
      icon: ReceiptText,
      label: t("dueMemos"),
    },
    {
      permission: PERMISSIONS.FINANCE_CREATE,
      href: "/dashboard/expenses",
      icon: TrendingDown,
      label: t("addExpense"),
    },
    {
      permission: PERMISSIONS.FINANCE_CREATE,
      href: "/dashboard/incomes",
      icon: Wallet,
      label: t("addIncome"),
    },
    {
      permission: PERMISSIONS.REPORTS_VIEW,
      href: "/dashboard/reports",
      icon: BarChart3,
      label: t("reports"),
    },
  ].filter((a) => can(a.permission) && !isHidden(a.href));

  return (
    <>
      <PageHeader title={t("welcome", { name: displayName })} description={t("description")} />
      <div className="space-y-6">
        {actions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {actions.map((a) => (
              <Button key={a.href} variant={a.hint ? "default" : "outline"} asChild>
                <Link href={a.href}>
                  <a.icon />
                  {a.label}
                  {a.hint && (
                    <kbd className="ml-1 rounded bg-primary-foreground/20 px-1.5 text-[10px]">
                      {a.hint}
                    </kbd>
                  )}
                </Link>
              </Button>
            ))}
          </div>
        )}
        <Can permission={PERMISSIONS.INVOICE_REMINDERS}>
          <PaymentReminders />
          <DeliveryReminders />
        </Can>
        <Can permission={PERMISSIONS.REPORTS_VIEW}>
          <FinanceKpis />
        </Can>
        <Can permission={PERMISSIONS.INVOICE_VIEW}>
          <RecentInvoices />
        </Can>
      </div>
    </>
  );
}
