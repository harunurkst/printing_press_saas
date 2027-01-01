"use client";

import { ArrowLeft, ReceiptText, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import DateInput from "@/components/forms/DateInput";
import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import PhoneLink from "@/components/common/PhoneLink";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MemoLink from "@/features/invoicing/components/MemoLink";
import { Link } from "@/i18n/navigation";
import {
  addDays,
  isFilterDate,
  isIsoDate,
  monthRange,
  todayInDhaka,
  useDateFormat,
} from "@/lib/dates";
import { TONE } from "@/lib/statusStyles";

import { useCollections, useReportEntries, useSalesMemos, useSummary } from "../hooks/queries";
import { reportsHref } from "../links";
import { REPORT_FIGURES, type EntryKind, type ReportFigure, type ReportRowsQuery } from "../types";

type Rows = { query: ReportRowsQuery; total: string; onPageChange: (page: number) => void };

function Empty() {
  const t = useTranslations("finance.reports");
  return <EmptyState icon={ReceiptText} title={t("nothing")} />;
}

function TotalRow({ span, total }: { span: number; total: string }) {
  const t = useTranslations("finance.reports");
  return (
    <TableFooter>
      <TableRow>
        <TableCell colSpan={span} className="font-semibold">
          {t("total")}
        </TableCell>
        <TableCell className="text-right font-semibold">
          <Money value={total} />
        </TableCell>
      </TableRow>
    </TableFooter>
  );
}

function SalesRows({ query, total, onPageChange }: Rows) {
  const t = useTranslations("finance.details");
  const { formatDate } = useDateFormat();
  const rows = useSalesMemos(query);
  if (rows.isPending) return <TableSkeleton />;
  if (rows.isError) return <ErrorState error={rows.error} onRetry={() => void rows.refetch()} />;
  if (rows.data.count === 0) return <Empty />;
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("memo")}</TableHead>
            <TableHead>{t("date")}</TableHead>
            <TableHead>{t("customer")}</TableHead>
            <TableHead>{t("createdBy")}</TableHead>
            <TableHead className="text-right">{t("paid")}</TableHead>
            <TableHead className="text-right">{t("due")}</TableHead>
            <TableHead className="text-right">{t("memoTotal")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.data.results.map((m) => (
            <TableRow key={m.id}>
              <TableCell>
                <MemoLink memo={m} />
              </TableCell>
              <TableCell>{formatDate(m.date)}</TableCell>
              <TableCell>
                <div className="font-medium">{m.customer_name}</div>
                <PhoneLink mobile={m.customer_mobile} />
              </TableCell>
              <TableCell>{m.created_by}</TableCell>
              <TableCell className="text-right">
                <Money value={m.paid} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={m.due} />
              </TableCell>
              <TableCell className="text-right">
                <Money value={m.total} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TotalRow span={6} total={total} />
      </Table>
      <Pager page={query.page} count={rows.data.count} onPageChange={onPageChange} />
    </>
  );
}

function CollectionRows({ query, total, onPageChange }: Rows) {
  const t = useTranslations("finance.details");
  const tMethod = useTranslations("invoicing.paymentMethod");
  const { formatDateTime } = useDateFormat();
  const rows = useCollections(query);
  if (rows.isPending) return <TableSkeleton />;
  if (rows.isError) return <ErrorState error={rows.error} onRetry={() => void rows.refetch()} />;
  if (rows.data.count === 0) return <Empty />;
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("time")}</TableHead>
            <TableHead>{t("memo")}</TableHead>
            <TableHead>{t("customer")}</TableHead>
            <TableHead>{t("method")}</TableHead>
            <TableHead>{t("receivedBy")}</TableHead>
            <TableHead>{t("note")}</TableHead>
            <TableHead className="text-right">{t("amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.data.results.map((p) => (
            <TableRow key={p.id}>
              <TableCell className="tabular-nums">{formatDateTime(p.paid_at)}</TableCell>
              <TableCell>
                <MemoLink memo={p.memo} />
              </TableCell>
              <TableCell>
                <div className="font-medium">{p.customer_name}</div>
                <PhoneLink mobile={p.customer_mobile} />
              </TableCell>
              <TableCell>{tMethod(p.method)}</TableCell>
              <TableCell>{p.received_by}</TableCell>
              <TableCell className="space-y-1 text-sm whitespace-normal">
                {p.kind === "refund" && <Badge className={TONE.error}>{t("refund")}</Badge>}
                {p.collected_on && (
                  <div>
                    {t("takenOn")} <MemoLink memo={p.collected_on} />
                  </div>
                )}
                {p.note && <div className="text-muted-foreground">{p.note}</div>}
              </TableCell>
              <TableCell className="text-right">
                <Money value={p.amount} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TotalRow span={6} total={total} />
      </Table>
      <Pager page={query.page} count={rows.data.count} onPageChange={onPageChange} />
    </>
  );
}

function EntryRows({ kind, query, total, onPageChange }: Rows & { kind: EntryKind }) {
  const t = useTranslations("finance.details");
  const tMethod = useTranslations("invoicing.paymentMethod");
  const { formatDate } = useDateFormat();
  const rows = useReportEntries(kind, query);
  if (rows.isPending) return <TableSkeleton />;
  if (rows.isError) return <ErrorState error={rows.error} onRetry={() => void rows.refetch()} />;
  if (rows.data.count === 0) return <Empty />;
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("date")}</TableHead>
            <TableHead>{t("category")}</TableHead>
            <TableHead>{t("note")}</TableHead>
            <TableHead>{t("method")}</TableHead>
            <TableHead>{t("recordedBy")}</TableHead>
            <TableHead className="text-right">{t("amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.data.results.map((e) => (
            <TableRow key={e.id}>
              <TableCell>{formatDate(e.date)}</TableCell>
              <TableCell className="font-medium">{e.category.name}</TableCell>
              <TableCell className="max-w-xs whitespace-normal">{e.note}</TableCell>
              <TableCell>{tMethod(e.method)}</TableCell>
              <TableCell>{e.created_by}</TableCell>
              <TableCell className="text-right">
                <Money value={e.amount} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
        <TotalRow span={5} total={total} />
      </Table>
      <Pager page={query.page} count={rows.data.count} onPageChange={onPageChange} />
    </>
  );
}

const FIGURE_LABEL: Record<ReportFigure, string> = {
  sales: "sales",
  collected: "collected",
  other_income: "otherIncome",
  expenses: "expenses",
};

/** The rows behind one figure of the report, for a day or a range (opened from the report). */
export default function ReportDetailsView() {
  const t = useTranslations("finance.details");
  const tReports = useTranslations("finance.reports");
  const { formatDate } = useDateFormat();
  const today = todayInDhaka();
  const [params, setParams] = useQueryStates({
    figure: parseAsStringLiteral(REPORT_FIGURES).withDefault("collected"),
    from: parseAsString.withDefault(today),
    to: parseAsString.withDefault(today),
    page: parseAsInteger.withDefault(1),
    category: parseAsInteger,
  });
  const valid = isIsoDate(params.from) && isIsoDate(params.to) && params.from <= params.to;
  // The figures come from the report itself, so each tab's total is exactly the report's.
  const summary = useSummary(params.from, params.to, valid);
  const oneDay = params.from === params.to;
  const entryFigure = params.figure === "expenses" || params.figure === "other_income";
  // One category's rows, opened from its line in the report's breakdown.
  const category = entryFigure ? params.category : null;
  const categoryLine =
    category === null || !summary.data
      ? undefined
      : (params.figure === "expenses"
          ? summary.data.expenses_by_category
          : summary.data.other_income_by_category
        ).find((c) => c.category_id === category);
  const query: ReportRowsQuery = {
    date_from: params.from,
    date_to: params.to,
    page: params.page,
    ...(category !== null && { category }),
  };
  const onPageChange = (page: number) => void setParams({ page });
  const back = monthRange(params.from);
  const period = oneDay
    ? formatDate(params.from)
    : t("range", { from: formatDate(params.from), to: formatDate(params.to) });

  function showDay(day: string) {
    void setParams({ from: day, to: day, page: 1 });
  }

  return (
    <>
      <PageHeader
        title={t("title", { period })}
        description={t("description")}
        actions={
          <Button variant="outline" asChild>
            <Link href={reportsHref(back.from, back.to)}>
              <ArrowLeft />
              {t("back")}
            </Link>
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="grid gap-1.5">
          <Label htmlFor="details-from">{tReports("from")}</Label>
          <DateInput
            id="details-from"
            className="w-40"
            value={params.from}
            onChange={(v) => isFilterDate(v) && v && void setParams({ from: v, page: 1 })}
          />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="details-to">{tReports("to")}</Label>
          <DateInput
            id="details-to"
            className="w-40"
            value={params.to}
            onChange={(v) => isFilterDate(v) && v && void setParams({ to: v, page: 1 })}
          />
        </div>
        <Button
          variant="outline"
          onClick={() => void setParams({ from: back.from, to: back.to, page: 1 })}
        >
          {t("wholeMonth")}
        </Button>
      </div>

      {oneDay && valid && (
        <div className="mb-4 flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => showDay(addDays(params.from, -1))}>
            {t("previousDay")}
          </Button>
          <Button
            variant="outline"
            disabled={params.from >= today}
            onClick={() => showDay(addDays(params.from, 1))}
          >
            {t("nextDay")}
          </Button>
        </div>
      )}

      {!valid && <p className="text-error text-sm">{tReports("invalidRange")}</p>}
      {summary.isError && (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      )}

      {valid && (
        <Tabs
          value={params.figure}
          onValueChange={(v) =>
            void setParams({ figure: v as ReportFigure, page: 1, category: null })
          }
          className="space-y-4"
        >
          <TabsList className="h-auto flex-wrap">
            {REPORT_FIGURES.map((figure) => (
              <TabsTrigger key={figure} value={figure} className="gap-2">
                {tReports(FIGURE_LABEL[figure])}
                {summary.data && <Money value={summary.data[figure]} />}
              </TabsTrigger>
            ))}
          </TabsList>

          {category !== null && summary.data && (
            <div className="flex flex-wrap items-center gap-3">
              <p className="font-medium">
                {t("categoryTotal", { category: categoryLine?.category ?? "—" })}{" "}
                <Money value={categoryLine?.amount ?? "0"} className="font-semibold" />
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void setParams({ category: null, page: 1 })}
              >
                <X />
                {t("allCategories")}
              </Button>
            </div>
          )}

          <Card className="gap-0 overflow-hidden py-0">
            {!summary.data && <TableSkeleton />}
            {summary.data && params.figure === "sales" && (
              <SalesRows query={query} total={summary.data.sales} onPageChange={onPageChange} />
            )}
            {summary.data && params.figure === "collected" && (
              <CollectionRows
                query={query}
                total={summary.data.collected}
                onPageChange={onPageChange}
              />
            )}
            {summary.data && (params.figure === "other_income" || params.figure === "expenses") && (
              <EntryRows
                key={params.figure}
                kind={params.figure === "expenses" ? "expense" : "income"}
                query={query}
                total={
                  categoryLine?.amount ?? (category === null ? summary.data[params.figure] : "0")
                }
                onPageChange={onPageChange}
              />
            )}
          </Card>
        </Tabs>
      )}
    </>
  );
}
