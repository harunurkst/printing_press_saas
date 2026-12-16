"use client";

import { Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, useQueryStates } from "nuqs";
import { useEffect, useState } from "react";

import PhoneLink from "@/components/common/PhoneLink";
import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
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
import { useDebounce } from "@/hooks/useDebounce";
import { Link, useRouter } from "@/i18n/navigation";
import { todayInDhaka, useDateFormat } from "@/lib/dates";
import { customerHref } from "@/features/invoicing/links";

import { useCustomers } from "../hooks/queries";

export default function CustomerList() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.customers");
  const router = useRouter();
  const [params, setParams] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    q: parseAsString.withDefault(""),
  });
  const [search, setSearch] = useState(params.q);
  const debounced = useDebounce(search, 300);

  useEffect(() => {
    if (debounced !== params.q) void setParams({ q: debounced, page: 1 });
  }, [debounced, params.q, setParams]);

  const query = useCustomers({ page: params.page, search: params.q });

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Card className="gap-0 overflow-hidden py-0">
        <div className="border-b p-4">
          <Input
            type="search"
            aria-label={t("search")}
            placeholder={t("search")}
            className="max-w-sm"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        {query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data?.results.length === 0 && <EmptyState icon={Users} title={t("empty")} />}
        {query.data && query.data.results.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("mobile")}</TableHead>
                  <TableHead>{t("address")}</TableHead>
                  <TableHead>{t("since")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.results.map((c) => {
                  const href = customerHref(c.id);
                  return (
                    <TableRow
                      key={c.id}
                      className="cursor-pointer"
                      onClick={() => router.push(href)}
                    >
                      <TableCell className="font-medium">
                        <Link href={href} onClick={(e) => e.stopPropagation()}>
                          {c.name}
                        </Link>
                      </TableCell>
                      <TableCell>
                        <PhoneLink mobile={c.mobile} />
                      </TableCell>
                      <TableCell className="text-muted-foreground max-w-xs truncate">
                        {c.address}
                      </TableCell>
                      <TableCell>{formatDate(todayInDhaka(new Date(c.created_at)))}</TableCell>
                    </TableRow>
                  );
                })}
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
    </>
  );
}
