"use client";

import { History, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import DateInput from "@/components/forms/DateInput";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { MemoChange } from "@/features/invoicing/components/MemoHistory";
import MemoLink from "@/features/invoicing/components/MemoLink";
import { useDebounce } from "@/hooks/useDebounce";
import { addDays, isFilterDate, todayInDhaka, useDateFormat } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";
import { TONE } from "@/lib/statusStyles";
import { cn } from "@/lib/utils";

import { useActivity, useActivityUsers } from "../hooks/queries";
import { ACTIVITY_KINDS, type Activity, type ActivityKind } from "../types";

const ALL = "all";

const KIND_TONE: Record<ActivityKind, string> = {
  memo_created: TONE.info,
  memo_changed: TONE.warning,
  memo_cancelled: TONE.error,
  payment: TONE.success,
  refund: TONE.error,
  expense: TONE.neutral,
  income: TONE.success,
  entry_voided: TONE.error,
  stock: TONE.ready,
};

/** What happened, beyond its kind: changed fields, note, stock moved. */
function Details({ row }: { row: Activity }) {
  const t = useTranslations("activity");
  const tMethod = useTranslations("invoicing.paymentMethod");
  const tStock = useTranslations("stock");
  const tEntry = useTranslations("activity.entryKinds");
  const parts: React.ReactNode[] = [];

  if (row.customer_name) parts.push(<span key="customer">{row.customer_name}</span>);
  if (row.description) {
    const what = row.kind === "entry_voided" && row.entry_kind;
    parts.push(
      <span key="description" className="font-medium">
        {what ? `${tEntry(what)}: ${row.description}` : row.description}
      </span>,
    );
  }
  if (row.method) parts.push(<span key="method">{tMethod(row.method)}</span>);
  if (row.collected_on) {
    parts.push(
      <span key="collected">
        {t("takenOn")} <MemoLink memo={row.collected_on} />
      </span>,
    );
  }
  if (row.stock_type && row.quantity) {
    parts.push(
      <span key="stock">
        {tStock(`types.${row.stock_type}`)} {formatQuantity(row.quantity)}{" "}
        {row.unit && tStock(`units.${row.unit}`)}
      </span>,
    );
  }
  if (row.note) {
    const label = row.kind === "entry_voided" ? t("voidReason") : t("note");
    parts.push(
      <span key="note" className="text-muted-foreground">
        {label}: {row.note}
      </span>,
    );
  }

  return (
    <div className="space-y-1">
      {parts.length > 0 && (
        <div className="flex flex-wrap gap-x-2">
          {parts.map((part, i) => (
            <span key={i} className="flex gap-x-2">
              {i > 0 && <span aria-hidden>·</span>}
              {part}
            </span>
          ))}
        </div>
      )}
      {row.changes?.map((change) => (
        <MemoChange key={change.field} change={change} />
      ))}
    </div>
  );
}

/** Everything done in the press on the chosen days, newest first, for the owner's review. */
export default function ActivityLog() {
  const t = useTranslations("activity");
  const { formatDateTime } = useDateFormat();
  const today = todayInDhaka();
  const [filters, setFilters] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    from: parseAsString.withDefault(today),
    to: parseAsString.withDefault(today),
    user: parseAsInteger,
    kind: parseAsStringLiteral(ACTIVITY_KINDS),
    memo: parseAsInteger,
  });
  const [memoText, setMemoText] = useState(filters.memo ? String(filters.memo) : "");
  const typedMemo = useDebounce(memoText.trim(), 300);
  useEffect(() => {
    const memo = /^\d+$/.test(typedMemo) && Number(typedMemo) > 0 ? Number(typedMemo) : null;
    if (memo !== filters.memo) void setFilters({ memo, page: 1 });
  }, [typedMemo, filters.memo, setFilters]);

  const valid = Boolean(filters.from && filters.to && filters.from <= filters.to);
  const users = useActivityUsers();
  const query = useActivity(
    {
      page: filters.page,
      date_from: filters.from,
      date_to: filters.to,
      user: filters.user ?? undefined,
      kind: filters.kind ?? undefined,
      memo_no: filters.memo ?? undefined,
    },
    valid,
  );
  const oneDay = filters.from === filters.to;

  function showDay(day: string) {
    void setFilters({ from: day, to: day, page: 1 });
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" onClick={() => void query.refetch()}>
            <RefreshCw className={cn(query.isFetching && "animate-spin")} />
            {t("refresh")}
          </Button>
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          <div className="grid gap-1.5">
            <Label htmlFor="activity-from">{t("from")}</Label>
            <DateInput
              id="activity-from"
              className="w-40"
              value={filters.from}
              onChange={(v) => isFilterDate(v) && v && void setFilters({ from: v, page: 1 })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="activity-to">{t("to")}</Label>
            <DateInput
              id="activity-to"
              className="w-40"
              value={filters.to}
              onChange={(v) => isFilterDate(v) && v && void setFilters({ to: v, page: 1 })}
            />
          </div>
          <Button variant="outline" onClick={() => showDay(addDays(filters.from, -1))}>
            {t("previousDay")}
          </Button>
          <Button
            variant={oneDay && filters.from === today ? "default" : "outline"}
            onClick={() => showDay(today)}
          >
            {t("today")}
          </Button>
          <Button
            variant="outline"
            disabled={oneDay && filters.from >= today}
            onClick={() => showDay(addDays(filters.from, 1))}
          >
            {t("nextDay")}
          </Button>
          <div className="grid gap-1.5">
            <Label htmlFor="activity-user">{t("user")}</Label>
            <Select
              value={filters.user ? String(filters.user) : ALL}
              onValueChange={(v) =>
                void setFilters({ user: v === ALL ? null : Number(v), page: 1 })
              }
            >
              <SelectTrigger id="activity-user" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("allUsers")}</SelectItem>
                {users.data?.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.username}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="activity-kind">{t("kind")}</Label>
            <Select
              value={filters.kind ?? ALL}
              onValueChange={(v) =>
                void setFilters({ kind: v === ALL ? null : (v as ActivityKind), page: 1 })
              }
            >
              <SelectTrigger id="activity-kind" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("allKinds")}</SelectItem>
                {ACTIVITY_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {t(`kinds.${k}`)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="activity-memo">{t("memoFilter")}</Label>
            <Input
              id="activity-memo"
              className="w-32"
              inputMode="numeric"
              value={memoText}
              onChange={(e) => setMemoText(e.target.value)}
              onKeyDown={(e) => e.key === "Escape" && setMemoText("")}
            />
          </div>
        </div>

        {!valid && <p className="text-error p-4 text-sm">{t("invalidRange")}</p>}
        {valid && query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {valid && query.data?.results.length === 0 && (
          <EmptyState icon={History} title={t("empty")} description={t("emptyHint")} />
        )}
        {valid && query.data && query.data.results.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-44">{t("time")}</TableHead>
                  <TableHead className="w-28">{t("user")}</TableHead>
                  <TableHead className="w-40">{t("kind")}</TableHead>
                  <TableHead className="w-24">{t("memo")}</TableHead>
                  <TableHead>{t("details")}</TableHead>
                  <TableHead className="text-right">{t("amount")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.results.map((row) => (
                  <TableRow key={row.id} className="align-top">
                    <TableCell className="tabular-nums">{formatDateTime(row.at)}</TableCell>
                    <TableCell>{row.user ?? "—"}</TableCell>
                    <TableCell>
                      <Badge className={KIND_TONE[row.kind]}>{t(`kinds.${row.kind}`)}</Badge>
                    </TableCell>
                    <TableCell>{row.memo && <MemoLink memo={row.memo} />}</TableCell>
                    <TableCell className="text-sm whitespace-normal">
                      <Details row={row} />
                    </TableCell>
                    <TableCell className="text-right">
                      {row.amount !== null && (
                        <Money
                          value={row.amount}
                          className={cn(row.kind === "entry_voided" && "line-through")}
                        />
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager
              page={filters.page}
              count={query.data.count}
              onPageChange={(page) => void setFilters({ page })}
            />
          </>
        )}
      </Card>
    </>
  );
}
