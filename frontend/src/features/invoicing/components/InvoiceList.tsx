"use client";

import {
  CreditCard,
  Download,
  FilePlus2,
  Loader2,
  Printer,
  ReceiptText,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import {
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
} from "nuqs";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";

import DateInput from "@/components/forms/DateInput";
import PhoneLink from "@/components/common/PhoneLink";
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
import Can from "@/features/rbac/components/Can";
import { useCan } from "@/features/rbac/hooks/useCan";
import { useDebounce } from "@/hooks/useDebounce";
import { Link, useRouter } from "@/i18n/navigation";
import { isFilterDate, todayInDhaka, useDateFormat } from "@/lib/dates";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { cn } from "@/lib/utils";
import { invoiceHref, invoicePrintHref } from "@/features/invoicing/links";
import { moneySign } from "@/lib/money";

import { useInvoices, useSections } from "../hooks/queries";
import { MEMO_SEARCH_ID, memoToOpenOnEnter, newMemoMobile, searchTermFor } from "../search";
import {
  CHANNELS,
  ORDER_STATUSES,
  type Channel,
  type InvoiceListItem,
  type OrderStatus,
} from "../types";

import ChannelBadge from "./ChannelBadge";
import DownloadMemosDialog from "./DownloadMemosDialog";
import Highlight from "./Highlight";
import PaymentDialog from "./PaymentDialog";
import OrderStatusBadge from "./OrderStatusBadge";
import PaymentStatusBadge from "./PaymentStatusBadge";

const ALL = "all";
const ROW_LINK = "[data-row-link]";

const filterParsers = {
  page: parseAsInteger.withDefault(1),
  q: parseAsString.withDefault(""),
  status: parseAsStringLiteral(["active", "cancelled"] as const),
  order: parseAsStringLiteral(ORDER_STATUSES),
  channel: parseAsStringLiteral(CHANNELS),
  due: parseAsBoolean.withDefault(false),
  from: parseAsString.withDefault(""),
  to: parseAsString.withDefault(""),
  section: parseAsInteger,
  open: parseAsBoolean, // set by the top-bar search: act on its Enter once results arrive
};

/**
 * The memo search, the most used screen. One box finds a memo by number, any part of the
 * mobile, or the customer's name. Keyboard: "/" or F3 focuses it, ↓/↑ move through results,
 * Enter opens, Esc clears.
 */
export default function InvoiceList() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.list");
  const tOrder = useTranslations("invoicing.orderStatus");
  const tChannel = useTranslations("invoicing.channel");
  const router = useRouter();
  const { can } = useCan();
  const [filters, setFilters] = useQueryStates(filterParsers);
  const [search, setSearch] = useState(filters.q);
  // Enter pressed before the debounced search reached the server: open once results arrive.
  const pendingEnter = useRef<string | null>(filters.open ? filters.q.trim() : null);
  const debouncedSearch = useDebounce(search, 250);
  const [paying, setPaying] = useState<InvoiceListItem | null>(null);
  const [downloading, setDownloading] = useState(false);
  const sections = useSections();
  const searchRef = useRef<HTMLInputElement>(null);
  const tableRef = useRef<HTMLTableSectionElement>(null);

  const today = todayInDhaka();
  const isToday = filters.from === today && filters.to === today;
  const moreFilterCount = [
    filters.status,
    filters.order,
    filters.channel,
    filters.section,
    !isToday && (filters.from || filters.to),
  ].filter(Boolean).length;
  const [showMore, setShowMore] = useState(moreFilterCount > 0);
  const hasFilters = Boolean(
    filters.q.trim() || filters.due || filters.from || filters.to || moreFilterCount,
  );

  const query = useInvoices({
    page: filters.page,
    q: filters.q.trim(),
    status: filters.status ?? "",
    order_status: filters.order ?? "",
    channel: filters.channel ?? "",
    has_due: filters.due || undefined,
    date_from: filters.from,
    date_to: filters.to,
    section: filters.section ?? undefined,
  });
  const results = query.data?.results; // stable reference, safe as an effect dependency
  const settled = query.isSuccess && !query.isPlaceholderData; // results belong to filters.q

  useEffect(() => {
    if (filters.open) void setFilters({ open: null }); // one-shot; Back shouldn't re-open
  }, [filters.open, setFilters]);

  useEffect(() => {
    if (debouncedSearch !== filters.q) void setFilters({ q: debouncedSearch, page: 1 });
    // Only react to typing; filters.q changing elsewhere (Clear) also resets `search`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  useEffect(() => {
    if (!settled || !results || pendingEnter.current === null) return;
    if (pendingEnter.current === filters.q.trim()) {
      const memo = memoToOpenOnEnter(filters.q, results);
      if (memo) router.push(invoiceHref(memo.id));
    }
    pendingEnter.current = null;
  }, [settled, filters.q, results, router]);

  function rowLinks(): HTMLElement[] {
    return Array.from(tableRef.current?.querySelectorAll<HTMLElement>(ROW_LINK) ?? []);
  }

  function onSearchKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      rowLinks().at(0)?.focus();
    } else if (event.key === "Escape") {
      if (search) setSearch("");
      else event.currentTarget.blur();
    } else if (event.key === "Enter") {
      event.preventDefault();
      if (search !== filters.q) {
        void setFilters({ q: search, page: 1 }); // don't wait for the debounce
        pendingEnter.current = search.trim();
      } else if (settled) {
        const memo = memoToOpenOnEnter(search, results ?? []);
        if (memo) router.push(invoiceHref(memo.id));
      } else {
        pendingEnter.current = search.trim();
      }
    }
  }

  function onRowsKeyDown(event: KeyboardEvent<HTMLTableSectionElement>) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    const links = rowLinks();
    const index = links.indexOf(event.target as HTMLElement);
    if (index < 0) return;
    event.preventDefault();
    if (event.key === "ArrowUp" && index === 0) searchRef.current?.focus();
    else links.at(event.key === "ArrowDown" ? index + 1 : index - 1)?.focus();
  }

  function clearFilters() {
    setSearch("");
    void setFilters(null);
    searchRef.current?.focus();
  }

  const term = searchTermFor(filters.q);
  const noResults = query.data?.results.length === 0;
  // A full mobile with no memos (and no other filter hiding them): offer to start one.
  const offerNewMemoFor =
    !filters.due && !isToday && moreFilterCount === 0 ? newMemoMobile(filters.q) : null;

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Can permission={PERMISSIONS.DATA_EXPORT}>
              <Button variant="outline" onClick={() => setDownloading(true)}>
                <Download />
                {t("download")}
              </Button>
            </Can>
            <Can permission={PERMISSIONS.INVOICE_CREATE}>
              <Button asChild>
                <Link href="/dashboard/invoices/new">
                  <FilePlus2 />
                  {t("new")}
                  <kbd className="bg-primary-foreground/20 ml-1 rounded px-1.5 text-[10px]">F2</kbd>
                </Link>
              </Button>
            </Can>
          </>
        }
      />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="space-y-3 border-b p-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative min-w-64 flex-1 md:max-w-xl">
              <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2" />
              <Input
                id={MEMO_SEARCH_ID}
                ref={searchRef}
                type="search"
                role="searchbox"
                aria-label={t("searchLabel")}
                aria-describedby="memo-search-hint"
                placeholder={t("searchPlaceholder")}
                className="h-11 pr-10 pl-10 text-base [&::-webkit-search-cancel-button]:hidden"
                autoComplete="off"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                onKeyDown={onSearchKeyDown}
              />
              <div className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center">
                {query.isFetching ? (
                  <Loader2
                    className="text-muted-foreground mr-1 size-4 animate-spin"
                    aria-label={t("searching")}
                  />
                ) : (
                  search && (
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => {
                        setSearch("");
                        searchRef.current?.focus();
                      }}
                      aria-label={t("clearSearch")}
                    >
                      <X />
                    </Button>
                  )
                )}
              </div>
            </div>
            <Button
              variant={filters.due ? "default" : "outline"}
              aria-pressed={filters.due}
              onClick={() => void setFilters({ due: !filters.due, page: 1 })}
            >
              {t("dueOnly")}
            </Button>
            <Button
              variant={isToday ? "default" : "outline"}
              aria-pressed={isToday}
              onClick={() =>
                void setFilters(
                  isToday ? { from: "", to: "", page: 1 } : { from: today, to: today, page: 1 },
                )
              }
            >
              {t("today")}
            </Button>
            <Button
              variant="ghost"
              aria-expanded={showMore}
              aria-controls="memo-more-filters"
              onClick={() => setShowMore((v) => !v)}
            >
              <SlidersHorizontal />
              {t("moreFilters")}
              {moreFilterCount > 0 && <Badge variant="secondary">{moreFilterCount}</Badge>}
            </Button>
          </div>
          <p id="memo-search-hint" className="text-muted-foreground hidden text-xs md:block">
            {t("searchHint")}
          </p>

          {showMore && (
            <div id="memo-more-filters" className="flex flex-wrap items-end gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="status">{t("status")}</Label>
                <Select
                  value={filters.status ?? ALL}
                  onValueChange={(v) =>
                    void setFilters({
                      status: v === ALL ? null : (v as "active" | "cancelled"),
                      page: 1,
                    })
                  }
                >
                  <SelectTrigger id="status" className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{t("allStatuses")}</SelectItem>
                    <SelectItem value="active">{t("active")}</SelectItem>
                    <SelectItem value="cancelled">{t("cancelled")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="order-filter">{t("orderStatus")}</Label>
                <Select
                  value={filters.order ?? ALL}
                  onValueChange={(v) =>
                    void setFilters({ order: v === ALL ? null : (v as OrderStatus), page: 1 })
                  }
                >
                  <SelectTrigger id="order-filter" className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{t("allOrderStatuses")}</SelectItem>
                    {ORDER_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {tOrder(s)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="channel-filter">{tChannel("label")}</Label>
                <Select
                  value={filters.channel ?? ALL}
                  onValueChange={(v) =>
                    void setFilters({ channel: v === ALL ? null : (v as Channel), page: 1 })
                  }
                >
                  <SelectTrigger id="channel-filter" className="w-36">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{t("allChannels")}</SelectItem>
                    {CHANNELS.map((c) => (
                      <SelectItem key={c} value={c}>
                        {tChannel(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="section-filter">{t("section")}</Label>
                <Select
                  value={filters.section ? String(filters.section) : ALL}
                  onValueChange={(v) =>
                    void setFilters({ section: v === ALL ? null : Number(v), page: 1 })
                  }
                >
                  <SelectTrigger id="section-filter" className="w-40">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={ALL}>{t("allSections")}</SelectItem>
                    {sections.data?.map((s) => (
                      <SelectItem key={s.id} value={String(s.id)}>
                        {s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="from">{t("from")}</Label>
                <DateInput
                  id="from"
                  className="w-40"
                  value={filters.from}
                  onChange={(v) => isFilterDate(v) && void setFilters({ from: v, page: 1 })}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="to">{t("to")}</Label>
                <DateInput
                  id="to"
                  className="w-40"
                  value={filters.to}
                  onChange={(v) => isFilterDate(v) && void setFilters({ to: v, page: 1 })}
                />
              </div>
            </div>
          )}
        </div>

        {query.data && (
          <div
            className="text-muted-foreground flex items-center justify-between gap-2 px-4 py-2 text-sm"
            aria-live="polite"
          >
            <span>{t("count", { count: query.data.count })}</span>
            {hasFilters && (
              <Button variant="link" size="sm" className="h-auto p-0" onClick={clearFilters}>
                {t("clear")}
              </Button>
            )}
          </div>
        )}

        {query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}

        {noResults && offerNewMemoFor && (
          <EmptyState
            icon={ReceiptText}
            title={t("noMemosForMobile", { mobile: offerNewMemoFor })}
            description={t("noMemosForMobileHint")}
            action={
              can(PERMISSIONS.INVOICE_CREATE) && (
                <Button asChild>
                  <Link href={`/dashboard/invoices/new/?mobile=${offerNewMemoFor}`}>
                    <FilePlus2 />
                    {t("newMemoForMobile")}
                  </Link>
                </Button>
              )
            }
          />
        )}
        {noResults && !offerNewMemoFor && hasFilters && (
          <EmptyState
            icon={Search}
            title={t("noMatches")}
            description={t("noMatchesHint")}
            action={
              <Button variant="outline" onClick={clearFilters}>
                {t("clear")}
              </Button>
            }
          />
        )}
        {noResults && !hasFilters && <EmptyState icon={ReceiptText} title={t("empty")} />}

        {results && results.length > 0 && (
          <>
            <Table className={cn(query.isPlaceholderData && "opacity-60 transition-opacity")}>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-24">{t("memo")}</TableHead>
                  <TableHead className="w-32">{t("date")}</TableHead>
                  <TableHead>{t("customer")}</TableHead>
                  <TableHead>{t("section")}</TableHead>
                  <TableHead className="text-right">{t("total")}</TableHead>
                  <TableHead className="text-right">{t("due")}</TableHead>
                  <TableHead className="w-28">{t("status")}</TableHead>
                  <TableHead className="w-32">{t("orderStatus")}</TableHead>
                  <TableHead className="w-32">
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody ref={tableRef} onKeyDown={onRowsKeyDown}>
                {results.map((inv) => {
                  const hasDue = inv.status === "active" && moneySign(inv.due) > 0;
                  const exactMemo = term?.kind === "number" && term.term === String(inv.memo_no);
                  return (
                    <TableRow
                      key={inv.id}
                      className="group cursor-pointer focus-within:bg-muted/50"
                      onClick={() => router.push(invoiceHref(inv.id))}
                    >
                      <TableCell className="font-medium tabular-nums">
                        <Link
                          href={invoiceHref(inv.id)}
                          data-row-link
                          className="rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {exactMemo ? (
                            <mark className="bg-warning-subtle text-foreground rounded-sm">
                              #{inv.memo_no}
                            </mark>
                          ) : (
                            `#${inv.memo_no}`
                          )}
                        </Link>
                      </TableCell>
                      <TableCell>{formatDate(inv.date)}</TableCell>
                      <TableCell>
                        <div className="font-medium">
                          <Highlight
                            text={inv.customer_name}
                            term={term?.kind === "name" ? term.term : undefined}
                          />
                        </div>
                        <div className="text-muted-foreground text-xs tabular-nums">
                          <PhoneLink mobile={inv.customer_mobile}>
                            <Highlight
                              text={inv.customer_mobile}
                              term={term?.kind === "number" ? term.term : undefined}
                            />
                          </PhoneLink>
                        </div>
                      </TableCell>
                      <TableCell>{inv.sections.join(", ")}</TableCell>
                      <TableCell className="text-right">
                        <Money value={inv.total} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Money
                          value={inv.due}
                          className={hasDue ? "text-error font-medium" : "text-muted-foreground"}
                        />
                      </TableCell>
                      <TableCell>
                        <PaymentStatusBadge status={inv.payment_status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          <OrderStatusBadge status={inv.order_status} />
                          <ChannelBadge channel={inv.channel} />
                        </div>
                        {inv.assigned_to && (
                          <div className="mt-1 text-xs">
                            {t("assigned", { name: inv.assigned_to })}
                          </div>
                        )}
                        {inv.delivery_date && inv.order_status !== "delivered" && (
                          <div className="text-muted-foreground mt-1 text-xs">
                            {t("deliverBy", { date: formatDate(inv.delivery_date) })}
                          </div>
                        )}
                      </TableCell>
                      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1">
                          {hasDue && can(PERMISSIONS.INVOICE_PAY) && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setPaying(inv)}
                              aria-label={t("payOne", { memo: inv.memo_no })}
                            >
                              <CreditCard />
                              {t("pay")}
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            asChild
                            aria-label={t("printOne", { memo: inv.memo_no })}
                          >
                            <Link href={invoicePrintHref(inv.id)}>
                              <Printer />
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pager
              page={filters.page}
              count={query.data?.count ?? 0}
              onPageChange={(page) => void setFilters({ page })}
            />
          </>
        )}
      </Card>

      {downloading && <DownloadMemosDialog open onOpenChange={setDownloading} />}

      {paying && (
        <PaymentDialog
          key={paying.id}
          invoice={paying}
          open
          onOpenChange={(open) => !open && setPaying(null)}
        />
      )}
    </>
  );
}
