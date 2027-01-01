"use client";

import { useTranslations } from "next-intl";
import { parseAsString, useQueryStates } from "nuqs";

import DateInput from "@/components/forms/DateInput";
import Money from "@/components/common/Money";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { PAYMENT_METHODS } from "@/features/invoicing/types";
import { Link } from "@/i18n/navigation";
import { isFilterDate, monthRange, todayInDhaka, useDateFormat } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { moneySign } from "@/lib/money";

import { useDaily, useSummary } from "../hooks/queries";
import { reportDetailsHref } from "../links";
import type { CategoryAmount, ReportFigure } from "../types";

import KpiCard from "./KpiCard";

type BreakdownRow = { key: string; label: string; amount: string; href?: string };

/** Amounts by method or category; a line with `href` opens the rows behind it. */
function Breakdown({
  title,
  description,
  rows,
  total,
}: {
  title: string;
  description?: string;
  rows: BreakdownRow[];
  total: string;
}) {
  const t = useTranslations("finance.reports");
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-muted-foreground text-sm">{t("nothing")}</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {rows.map((r) => (
              <li key={r.key}>
                {r.href ? (
                  <Link
                    href={r.href}
                    aria-label={t("openCategory", { category: r.label })}
                    className="hover:text-primary focus-visible:ring-ring -mx-1 flex justify-between gap-4 rounded px-1 underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                  >
                    <span>{r.label}</span>
                    <Money value={r.amount} />
                  </Link>
                ) : (
                  <div className="flex justify-between gap-4">
                    <span>{r.label}</span>
                    <Money value={r.amount} />
                  </div>
                )}
              </li>
            ))}
            <li className="flex justify-between gap-4 border-t pt-2 font-semibold">
              <span>{t("total")}</span>
              <Money value={total} />
            </li>
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

/** A figure that opens the rows behind it. */
function FigureLink({
  figure,
  from,
  to,
  value,
  label,
}: {
  figure: ReportFigure;
  from: string;
  to: string;
  value: string;
  label: string;
}) {
  return (
    <Link
      href={reportDetailsHref(figure, from, to)}
      aria-label={label}
      className="hover:text-primary underline-offset-4 hover:underline"
    >
      <Money value={value} />
    </Link>
  );
}

const DAILY_FIGURES = ["sales", "collected", "other_income", "expenses"] as const;
const FIGURE_LABEL = {
  sales: "sales",
  collected: "collected",
  other_income: "otherIncome",
  expenses: "expenses",
} as const;

/** Income vs expense for a period. Figure definitions: docs/PLAN.md §6. */
export default function ReportsView() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("finance.reports");
  const tMethod = useTranslations("invoicing.paymentMethod");
  const thisMonth = monthRange(todayInDhaka());
  const [range, setRange] = useQueryStates({
    from: parseAsString.withDefault(thisMonth.from),
    to: parseAsString.withDefault(thisMonth.to),
  });
  const valid = Boolean(range.from && range.to && range.from <= range.to);
  const summary = useSummary(range.from, range.to, valid);
  const daily = useDaily(range.from, range.to, valid);

  function shiftMonth(delta: number) {
    const year = Number(range.from.slice(0, 4));
    const month = Number(range.from.slice(5, 7));
    const d = new Date(Date.UTC(year, month - 1 + delta, 1));
    const next = monthRange(d.toISOString().slice(0, 10));
    void setRange({ from: next.from, to: next.to });
  }

  const s = summary.data;
  const categoryRows = (figure: ReportFigure, rows: CategoryAmount[]): BreakdownRow[] =>
    rows.map((r) => ({
      key: String(r.category_id),
      label: r.category,
      amount: r.amount,
      href: reportDetailsHref(figure, range.from, range.to, r.category_id),
    }));

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="report-from">{t("from")}</Label>
          <DateInput
            id="report-from"
            className="w-40"
            value={range.from}
            onChange={(v) => isFilterDate(v) && void setRange({ from: v })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="report-to">{t("to")}</Label>
          <DateInput
            id="report-to"
            className="w-40"
            value={range.to}
            onChange={(v) => isFilterDate(v) && void setRange({ to: v })}
          />
        </div>
        <Button variant="outline" onClick={() => shiftMonth(-1)}>
          {t("previousMonth")}
        </Button>
        <Button variant="outline" onClick={() => void setRange(null)}>
          {t("thisMonth")}
        </Button>
        <Button variant="outline" onClick={() => shiftMonth(1)}>
          {t("nextMonth")}
        </Button>
      </div>

      {!valid && <p className="text-error text-sm">{t("invalidRange")}</p>}
      {valid && summary.isPending && <TableSkeleton rows={4} />}
      {summary.isError && (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      )}

      {s && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label={t("profit")} hint={t("profitHint")} value={s.profit} signed />
            <KpiCard label={t("netCash")} hint={t("netCashHint")} value={s.net_cash} signed />
            <KpiCard
              label={t("sales")}
              hint={t("salesHint")}
              value={s.sales}
              href={reportDetailsHref("sales", range.from, range.to)}
            />
            <KpiCard
              label={t("expenses")}
              hint={t("expensesHint")}
              value={s.expenses}
              href={reportDetailsHref("expenses", range.from, range.to)}
            />
            <KpiCard
              label={t("collected")}
              hint={t("collectedHint")}
              value={s.collected}
              href={reportDetailsHref("collected", range.from, range.to)}
            />
            <KpiCard
              label={t("otherIncome")}
              hint={t("otherIncomeHint")}
              value={s.other_income}
              href={reportDetailsHref("other_income", range.from, range.to)}
            />
            <KpiCard
              label={t("outstandingDue")}
              hint={t("outstandingDueHint")}
              value={s.outstanding_due}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-3">
            <Breakdown
              title={t("collectedByMethod")}
              description={t("collectedByMethodHint")}
              rows={PAYMENT_METHODS.map((m) => ({
                key: m,
                label: tMethod(m),
                amount: s.collected_by_method[m] ?? "0",
              }))}
              total={s.collected}
            />
            <Breakdown
              title={t("expensesByCategory")}
              description={t("byCategoryHint")}
              rows={categoryRows("expenses", s.expenses_by_category)}
              total={s.expenses}
            />
            <Breakdown
              title={t("otherIncomeByCategory")}
              description={t("byCategoryHint")}
              rows={categoryRows("other_income", s.other_income_by_category)}
              total={s.other_income}
            />
          </div>

          <Card className="gap-0 overflow-hidden py-0">
            <CardHeader className="border-b py-4">
              <CardTitle className="text-base">{t("daily")}</CardTitle>
              <CardDescription>{t("dailyHint")}</CardDescription>
            </CardHeader>
            {daily.isPending && <TableSkeleton />}
            {daily.isError && (
              <ErrorState error={daily.error} onRetry={() => void daily.refetch()} />
            )}
            {daily.data && (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("date")}</TableHead>
                    <TableHead className="text-right">{t("sales")}</TableHead>
                    <TableHead className="text-right">{t("collected")}</TableHead>
                    <TableHead className="text-right">{t("otherIncome")}</TableHead>
                    <TableHead className="text-right">{t("expenses")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {daily.data.map((row) => {
                    const empty = [row.sales, row.collected, row.other_income, row.expenses].every(
                      (v) => moneySign(v) === 0,
                    );
                    return (
                      <TableRow key={row.date} className={cn(empty && "text-muted-foreground")}>
                        <TableCell>
                          <Link
                            href={reportDetailsHref("collected", row.date, row.date)}
                            className="hover:text-primary underline-offset-4 hover:underline"
                          >
                            {formatDate(row.date)}
                          </Link>
                        </TableCell>
                        {DAILY_FIGURES.map((figure) => (
                          <TableCell key={figure} className="text-right">
                            <FigureLink
                              figure={figure}
                              from={row.date}
                              to={row.date}
                              value={row[figure]}
                              label={t("openFigure", {
                                figure: t(FIGURE_LABEL[figure]),
                                date: formatDate(row.date),
                              })}
                            />
                          </TableCell>
                        ))}
                      </TableRow>
                    );
                  })}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-semibold">{t("total")}</TableCell>
                    {DAILY_FIGURES.map((figure) => (
                      <TableCell key={figure} className="text-right font-semibold">
                        <FigureLink
                          figure={figure}
                          from={range.from}
                          to={range.to}
                          value={s[figure]}
                          label={t("openFigureTotal", { figure: t(FIGURE_LABEL[figure]) })}
                        />
                      </TableCell>
                    ))}
                  </TableRow>
                </TableFooter>
              </Table>
            )}
          </Card>
        </div>
      )}
    </>
  );
}
