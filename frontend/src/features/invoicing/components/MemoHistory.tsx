"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import Money from "@/components/common/Money";
import Pager from "@/components/common/Pager";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useDateFormat } from "@/lib/dates";
import { formatQuantity } from "@/lib/money";

import { useInvoiceHistory } from "../hooks/queries";
import type { ItemSnapshot, MemoFieldChange } from "../types";

function Lines({ label, items }: { label: string; items: ItemSnapshot[] }) {
  const t = useTranslations("invoicing.history");
  return (
    <div>
      <div className="text-muted-foreground text-xs">{label}</div>
      <ol className="list-inside list-decimal">
        {items.map((item, i) => (
          <li key={i}>
            {[item.section, item.description, item.gsm && `${item.gsm} GSM`]
              .filter(Boolean)
              .join(" · ")}
            {" · "}
            {item.unit_price === null ? (
              <>
                {item.quantity !== null && `${t("qty")} ${formatQuantity(item.quantity)} · `}
                <Money value={item.line_total} />
              </>
            ) : (
              <>
                {formatQuantity(item.quantity ?? "0")} × <Money value={item.unit_price} /> ={" "}
                <Money value={item.line_total} />
              </>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** One changed field of a memo, old → new. Also used by the activity log. */
export function MemoChange({ change }: { change: MemoFieldChange }) {
  const t = useTranslations("invoicing.history");
  const tOrder = useTranslations("invoicing.orderStatus");
  const tChannel = useTranslations("invoicing.channel");
  const { formatDate } = useDateFormat();
  const label = <span className="font-medium">{t(`fields.${change.field}`)}</span>;

  if (change.field === "items") {
    return (
      <div className="space-y-1">
        {label}
        <Lines label={t("before")} items={change.old} />
        <Lines label={t("after")} items={change.new} />
      </div>
    );
  }

  const { field } = change;
  function show(value: string | null): React.ReactNode {
    if (value === null || value === "") return t("empty");
    switch (field) {
      case "total":
      case "discount":
        return <Money value={value} />;
      case "date":
      case "delivery_date":
      case "payment_due_date":
        return formatDate(value);
      case "order_status":
        return tOrder(value);
      case "status":
        return t(`status.${value}`);
      case "note":
      case "cancel_reason":
      case "assigned_to":
        return value;
      case "channel":
        return tChannel(value);
    }
  }

  return (
    <div>
      {label}: <span className="text-muted-foreground">{show(change.old)}</span> →{" "}
      <span>{show(change.new)}</span>
    </div>
  );
}

/** Every saved change of a memo, newest first. Only shown to those allowed to see it. */
export default function MemoHistory({ invoiceId }: { invoiceId: number }) {
  const t = useTranslations("invoicing.history");
  const { formatDateTime } = useDateFormat();
  const [page, setPage] = useState(1);
  const query = useInvoiceHistory(invoiceId, page);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{t("title")}</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending && <TableSkeleton rows={2} />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data?.results.length === 0 && (
          <p className="text-muted-foreground text-sm">{t("none")}</p>
        )}
        <ul className="divide-y">
          {query.data?.results.map((entry) => (
            <li key={entry.id} className="space-y-1 py-3 text-sm">
              <div className="text-muted-foreground text-xs">
                {formatDateTime(entry.changed_at)} · {entry.changed_by}
              </div>
              {entry.changes.map((change) => (
                <MemoChange key={change.field} change={change} />
              ))}
            </li>
          ))}
        </ul>
        {query.data && <Pager page={page} count={query.data.count} onPageChange={setPage} />}
      </CardContent>
    </Card>
  );
}
