"use client";

import { ArrowLeft, History, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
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
import { Link } from "@/i18n/navigation";
import { useDateFormat } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";
import { cn } from "@/lib/utils";

import { useStockItem, useStockMovements } from "../hooks/queries";
import { MOVEMENT_TYPES } from "../types";

const ALL = "all";

/** Every stock in / out / adjustment, newest first; `?item=` narrows it to one item. */
export default function MovementList() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("stock.history");
  const tType = useTranslations("stock.types");
  const tUnit = useTranslations("stock.units");
  const [filters, setFilters] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    item: parseAsInteger,
    type: parseAsStringLiteral(MOVEMENT_TYPES),
    from: parseAsString.withDefault(""),
    to: parseAsString.withDefault(""),
  });
  const item = useStockItem(filters.item);
  const query = useStockMovements({
    page: filters.page,
    item: filters.item ?? undefined,
    type: filters.type ?? undefined,
    date_from: filters.from,
    date_to: filters.to,
  });

  return (
    <>
      <PageHeader
        title={item.data ? t("titleFor", { item: item.data.name }) : t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" asChild>
            <Link href="/dashboard/stock/">
              <ArrowLeft />
              {t("back")}
            </Link>
          </Button>
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          {filters.item !== null && (
            <Button
              variant="secondary"
              onClick={() => void setFilters({ item: null, page: 1 })}
              aria-label={t("clearItem")}
            >
              {item.data?.name ?? "…"}
              <X />
            </Button>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="type-filter">{t("type")}</Label>
            <Select
              value={filters.type ?? ALL}
              onValueChange={(v) =>
                void setFilters({
                  type: MOVEMENT_TYPES.find((type) => type === v) ?? null,
                  page: 1,
                })
              }
            >
              <SelectTrigger id="type-filter" className="w-40">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{t("allTypes")}</SelectItem>
                {MOVEMENT_TYPES.map((type) => (
                  <SelectItem key={type} value={type}>
                    {tType(type)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="move-from">{t("from")}</Label>
            <Input
              id="move-from"
              type="date"
              className="w-40"
              value={filters.from}
              onChange={(e) => void setFilters({ from: e.target.value, page: 1 })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="move-to">{t("to")}</Label>
            <Input
              id="move-to"
              type="date"
              className="w-40"
              value={filters.to}
              onChange={(e) => void setFilters({ to: e.target.value, page: 1 })}
            />
          </div>
        </div>

        {query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data?.results.length === 0 && <EmptyState icon={History} title={t("empty")} />}
        {query.data && query.data.results.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">{t("date")}</TableHead>
                  <TableHead>{t("item")}</TableHead>
                  <TableHead>{t("type")}</TableHead>
                  <TableHead className="text-right">{t("quantity")}</TableHead>
                  <TableHead className="text-right">{t("unitCost")}</TableHead>
                  <TableHead>{t("note")}</TableHead>
                  <TableHead>{t("recordedBy")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.results.map((m) => {
                  const negative = m.quantity.startsWith("-");
                  return (
                    <TableRow key={m.id}>
                      <TableCell>{formatDate(m.date)}</TableCell>
                      <TableCell className="font-medium">{m.item.name}</TableCell>
                      <TableCell>
                        <Badge variant={m.type === "adjust" ? "outline" : "secondary"}>
                          {tType(m.type)}
                        </Badge>
                      </TableCell>
                      <TableCell
                        className={cn(
                          "text-right whitespace-nowrap tabular-nums",
                          negative && "text-destructive",
                        )}
                      >
                        {negative ? "" : "+"}
                        {formatQuantity(m.quantity)} {tUnit(m.item.unit)}
                      </TableCell>
                      <TableCell className="text-right">
                        {m.unit_cost !== null && <Money value={m.unit_cost} />}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{m.note}</TableCell>
                      <TableCell>{m.created_by}</TableCell>
                    </TableRow>
                  );
                })}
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
