"use client";

import { Ban, Plus, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsBoolean, parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useState } from "react";

import DateInput from "@/components/forms/DateInput";
import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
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
import Can from "@/features/rbac/components/Can";
import { isFilterDate, todayInDhaka, useDateFormat } from "@/lib/dates";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";

import { useCategories, useEntries } from "../hooks/queries";
import type { Entry, EntryKind } from "../types";

import EntryDialog from "./EntryDialog";
import VoidEntryDialog from "./VoidEntryDialog";

const ALL = "all";

/** Expenses or other income: the two screens differ only in `kind`. */
export default function EntryList({ kind }: { kind: EntryKind }) {
  const { formatDate } = useDateFormat();
  const t = useTranslations(`finance.${kind}`);
  const tf = useTranslations("finance.entry");
  const tMethod = useTranslations("invoicing.paymentMethod");
  // Expenses open on today's, for the owner's daily check; "All dates" clears it (?from=&to=).
  const today = todayInDhaka();
  const defaultDay = kind === "expense" ? today : "";
  const [filters, setFilters] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    category: parseAsInteger,
    from: parseAsString.withDefault(defaultDay),
    to: parseAsString.withDefault(defaultDay),
    voided: parseAsBoolean.withDefault(false),
  });
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState<Entry | null>(null);
  const categories = useCategories(kind);

  const query = useEntries(kind, {
    page: filters.page,
    category: filters.category ?? undefined,
    date_from: filters.from,
    date_to: filters.to,
    is_void: filters.voided ? undefined : false,
  });

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Can permission={PERMISSIONS.FINANCE_CREATE}>
            <Button onClick={() => setAdding(true)}>
              <Plus />
              {t("add")}
            </Button>
          </Can>
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          <div className="grid gap-1.5">
            <Label htmlFor="category-filter">{tf("category")}</Label>
            <Select
              value={filters.category ? String(filters.category) : ALL}
              onValueChange={(v) =>
                void setFilters({ category: v === ALL ? null : Number(v), page: 1 })
              }
            >
              <SelectTrigger id="category-filter" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>{tf("allCategories")}</SelectItem>
                {categories.data?.map((c) => (
                  <SelectItem key={c.id} value={String(c.id)}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="entry-from">{tf("from")}</Label>
            <DateInput
              id="entry-from"
              className="w-40"
              value={filters.from}
              onChange={(v) => isFilterDate(v) && void setFilters({ from: v, page: 1 })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="entry-to">{tf("to")}</Label>
            <DateInput
              id="entry-to"
              className="w-40"
              value={filters.to}
              onChange={(v) => isFilterDate(v) && void setFilters({ to: v, page: 1 })}
            />
          </div>
          <Button
            variant="outline"
            disabled={filters.from === today && filters.to === today}
            onClick={() => void setFilters({ from: today, to: today, page: 1 })}
          >
            {tf("today")}
          </Button>
          <Button
            variant="outline"
            disabled={!filters.from && !filters.to}
            onClick={() => void setFilters({ from: "", to: "", page: 1 })}
          >
            {tf("allDates")}
          </Button>
          <Button
            variant={filters.voided ? "default" : "outline"}
            aria-pressed={filters.voided}
            onClick={() => void setFilters({ voided: !filters.voided, page: 1 })}
          >
            {tf("showVoided")}
          </Button>
        </div>

        {query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data?.results.length === 0 && <EmptyState icon={Wallet} title={t("empty")} />}
        {query.data && query.data.results.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-32">{tf("date")}</TableHead>
                  <TableHead>{tf("category")}</TableHead>
                  <TableHead>{tf("note")}</TableHead>
                  <TableHead>{tf("method")}</TableHead>
                  <TableHead>{tf("recordedBy")}</TableHead>
                  <TableHead className="text-right">{tf("amount")}</TableHead>
                  <TableHead className="w-12">
                    <span className="sr-only">{tf("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.results.map((e) => (
                  <TableRow key={e.id} className={cn(e.is_void && "text-muted-foreground")}>
                    <TableCell>{formatDate(e.date)}</TableCell>
                    <TableCell className="font-medium">
                      {e.category.name}
                      {e.is_void && (
                        <Badge variant="outline" className="ml-2" title={e.void_reason}>
                          {tf("voided")}
                        </Badge>
                      )}
                    </TableCell>
                    <TableCell className="max-w-xs truncate">
                      {e.is_void ? `${tf("voidReason")}: ${e.void_reason}` : e.note}
                    </TableCell>
                    <TableCell>{tMethod(e.method)}</TableCell>
                    <TableCell>{e.created_by}</TableCell>
                    <TableCell className="text-right">
                      <Money value={e.amount} className={cn(e.is_void && "line-through")} />
                    </TableCell>
                    <TableCell>
                      {!e.is_void && (
                        <Can permission={PERMISSIONS.FINANCE_VOID}>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            onClick={() => setVoiding(e)}
                            aria-label={tf("voidOne", { category: e.category.name })}
                          >
                            <Ban />
                          </Button>
                        </Can>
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

      <EntryDialog kind={kind} open={adding} onOpenChange={setAdding} />
      {voiding && (
        <VoidEntryDialog
          key={voiding.id}
          kind={kind}
          entry={voiding}
          onClose={() => setVoiding(null)}
        />
      )}
    </>
  );
}
