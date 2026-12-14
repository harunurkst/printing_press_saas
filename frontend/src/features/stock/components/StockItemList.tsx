"use client";

import { History, Minus, Package, Pencil, Plus, Scale } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsBoolean, parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Can from "@/features/rbac/components/Can";
import { useDebounce } from "@/hooks/useDebounce";
import { Link } from "@/i18n/navigation";
import { formatQuantity } from "@/lib/money";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

import { useStockItems } from "../hooks/queries";
import { stockMovementsHref } from "../links";
import type { MovementType, StockItem } from "../types";

import MovementDialog from "./MovementDialog";
import StockItemDialog from "./StockItemDialog";

type Dialog = { kind: "item"; item?: StockItem } | { kind: MovementType; item: StockItem };

/** Items with on hand and low-stock highlight; stock in / out / adjust from each row. */
export default function StockItemList() {
  const t = useTranslations("stock.list");
  const tUnit = useTranslations("stock.units");
  const [params, setParams] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    q: parseAsString.withDefault(""),
    low: parseAsBoolean.withDefault(false),
    inactive: parseAsBoolean.withDefault(false),
  });
  const [search, setSearch] = useState(params.q);
  const debounced = useDebounce(search, 300);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  useEffect(() => {
    if (debounced !== params.q) void setParams({ q: debounced, page: 1 });
  }, [debounced, params.q, setParams]);

  const query = useStockItems({
    page: params.page,
    search: params.q,
    low: params.low || undefined,
    is_active: params.inactive ? undefined : true,
  });

  const toggle = (key: "low" | "inactive") => void setParams({ [key]: !params[key], page: 1 });

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" asChild>
              <Link href={stockMovementsHref()}>
                <History />
                {t("history")}
              </Link>
            </Button>
            <Can permission={PERMISSIONS.STOCK_EDIT}>
              <Button onClick={() => setDialog({ kind: "item" })}>
                <Plus />
                {t("add")}
              </Button>
            </Can>
          </>
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            className="max-w-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Button
            variant={params.low ? "default" : "outline"}
            aria-pressed={params.low}
            onClick={() => toggle("low")}
          >
            {t("lowOnly")}
          </Button>
          <Button
            variant={params.inactive ? "default" : "outline"}
            aria-pressed={params.inactive}
            onClick={() => toggle("inactive")}
          >
            {t("showInactive")}
          </Button>
        </div>

        {query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data?.results.length === 0 && (
          <EmptyState icon={Package} title={t("empty")} description={t("emptyHint")} />
        )}
        {query.data && query.data.results.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead className="text-right">{t("onHand")}</TableHead>
                  <TableHead className="text-right">{t("reorderLevel")}</TableHead>
                  <TableHead className="text-right">
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.results.map((item) => (
                  <TableRow
                    key={item.id}
                    className={cn(!item.is_active && "text-muted-foreground")}
                  >
                    <TableCell className="font-medium">
                      {item.name}
                      {!item.is_active && (
                        <Badge variant="outline" className="ml-2">
                          {t("inactive")}
                        </Badge>
                      )}
                      {item.is_active && item.is_low && (
                        <Badge variant="destructive" className="ml-2">
                          {t("low")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell
                      className={cn(
                        "text-right tabular-nums",
                        item.is_active && item.is_low && "text-destructive font-medium",
                      )}
                    >
                      {formatQuantity(item.on_hand)} {tUnit(item.unit)}
                    </TableCell>
                    <TableCell className="text-muted-foreground text-right tabular-nums">
                      {formatQuantity(item.reorder_level)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Can permission={PERMISSIONS.STOCK_EDIT}>
                          {item.is_active && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setDialog({ kind: "in", item })}
                                aria-label={t("stockInOf", { item: item.name })}
                              >
                                <Plus />
                                {t("stockIn")}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setDialog({ kind: "out", item })}
                                aria-label={t("stockOutOf", { item: item.name })}
                              >
                                <Minus />
                                {t("stockOut")}
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                onClick={() => setDialog({ kind: "adjust", item })}
                                aria-label={t("adjustOf", { item: item.name })}
                                title={t("adjust")}
                              >
                                <Scale />
                              </Button>
                            </>
                          )}
                          <Button
                            size="icon-sm"
                            variant="ghost"
                            onClick={() => setDialog({ kind: "item", item })}
                            aria-label={t("editOf", { item: item.name })}
                            title={t("edit")}
                          >
                            <Pencil />
                          </Button>
                        </Can>
                        <Button size="icon-sm" variant="ghost" asChild title={t("history")}>
                          <Link
                            href={stockMovementsHref(item.id)}
                            aria-label={t("historyOf", { item: item.name })}
                          >
                            <History />
                          </Link>
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pager
              page={params.page}
              count={query.data.count}
              onPageChange={(page) => void setParams({ page })}
            />
          </>
        )}
      </Card>

      {dialog?.kind === "item" && (
        <StockItemDialog
          key={dialog.item?.id ?? "new"}
          item={dialog.item}
          open
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog && dialog.kind !== "item" && (
        <MovementDialog
          key={`${dialog.kind}-${dialog.item.id}`}
          type={dialog.kind}
          item={dialog.item}
          onClose={() => setDialog(null)}
        />
      )}
    </>
  );
}
