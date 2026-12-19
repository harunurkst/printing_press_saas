"use client";

import { Ban, CalendarClock, CreditCard, FileQuestion, Pencil, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import PhoneLink from "@/components/common/PhoneLink";
import Money from "@/components/common/Money";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import Can from "@/features/rbac/components/Can";
import { Link } from "@/i18n/navigation";
import { todayInDhaka, useDateFormat } from "@/lib/dates";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { customerHref, invoiceHref, invoicePrintHref } from "@/features/invoicing/links";
import { moneySign } from "@/lib/money";

import { useInvoice } from "../hooks/queries";
import { useIdParam } from "../hooks/useIdParam";

import CancelInvoiceDialog from "./CancelInvoiceDialog";
import ChannelBadge from "./ChannelBadge";
import DueDateDialog from "./DueDateDialog";
import MemoHistory from "./MemoHistory";
import OrderStatusBadge from "./OrderStatusBadge";
import OrderStatusSelect from "./OrderStatusSelect";
import PaymentDialog from "./PaymentDialog";
import PaymentStatusBadge from "./PaymentStatusBadge";

function Info({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-muted-foreground text-xs">{label}</dt>
      <dd className="mt-0.5 text-sm">{children}</dd>
    </div>
  );
}

export default function InvoiceDetailView() {
  const { formatDate, formatDateTime } = useDateFormat();
  const t = useTranslations("invoicing.detail");
  const tMethod = useTranslations("invoicing.paymentMethod");
  const tChannel = useTranslations("invoicing.channel");
  const id = useIdParam();
  const query = useInvoice(id);
  const [paying, setPaying] = useState(false);
  const [changingDate, setChangingDate] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  if (id === null || query.error?.statusCode === 404) {
    return <EmptyState icon={FileQuestion} title={t("notFound")} />;
  }
  if (query.isPending) return <TableSkeleton />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const inv = query.data;
  const active = inv.status === "active";
  const hasDue = moneySign(inv.balance) > 0; // this memo or an older one
  const hasPrevious = inv.previous_memos.length > 0;
  const ownDue = active && moneySign(inv.due) > 0;
  const latest = inv.latest_due_memo; // its payment date replaces this memo's
  const overdue = !latest && inv.payment_due_date !== null && inv.payment_due_date < todayInDhaka();
  const paymentCount = inv.payments.filter((p) => p.kind === "payment").length;
  const showGsm = inv.items.some((i) => i.gsm !== null); // no empty column for non-paper work
  const labelSpan = showGsm ? 6 : 5;

  return (
    <>
      <PageHeader
        title={t("title", { memo: inv.memo_no })}
        description={formatDate(inv.date)}
        actions={
          <>
            <PaymentStatusBadge status={inv.payment_status} />
            {active ? (
              <Can
                permission={PERMISSIONS.INVOICE_STATUS}
                fallback={<OrderStatusBadge status={inv.order_status} />}
              >
                <OrderStatusSelect invoice={inv} />
              </Can>
            ) : (
              <OrderStatusBadge status={inv.order_status} />
            )}
            {active && hasDue && (
              <Can permission={PERMISSIONS.INVOICE_PAY}>
                <Button onClick={() => setPaying(true)}>
                  <CreditCard />
                  {t("takePayment")}
                </Button>
              </Can>
            )}
            <Button variant="outline" asChild>
              <Link href={invoicePrintHref(inv.id)}>
                <Printer />
                {t("print")}
              </Link>
            </Button>
            {active && (
              <Can permission={PERMISSIONS.INVOICE_EDIT}>
                <Button variant="outline" asChild>
                  <Link href={`/dashboard/invoices/edit/?id=${inv.id}`}>
                    <Pencil />
                    {t("edit")}
                  </Link>
                </Button>
              </Can>
            )}
            {active && (
              <Can permission={PERMISSIONS.INVOICE_CANCEL}>
                <Button
                  variant="ghost"
                  className="text-destructive"
                  onClick={() => setCancelling(true)}
                >
                  <Ban />
                  {t("cancel")}
                </Button>
              </Can>
            )}
          </>
        }
      />

      {!active && (
        <Alert variant="destructive" className="mb-4">
          <Ban />
          <AlertTitle>{t("cancelledTitle")}</AlertTitle>
          <AlertDescription>
            {t("cancelledBy", {
              user: inv.cancelled_by ?? "",
              when: inv.cancelled_at ? formatDateTime(inv.cancelled_at) : "",
            })}{" "}
            {inv.cancel_reason}
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-4">
          <Card>
            <CardContent>
              <dl className="grid gap-4 sm:grid-cols-4">
                <Info label={t("customer")}>
                  <Link href={customerHref(inv.customer.id)} className="font-medium">
                    {inv.customer.name}
                  </Link>
                </Info>
                <Info label={t("mobile")}>
                  <PhoneLink mobile={inv.customer.mobile} />
                </Info>
                <Info label={t("createdBy")}>{inv.created_by}</Info>
                <Info label={t("deliveryDate")}>
                  {inv.delivery_date ? formatDate(inv.delivery_date) : "—"}
                </Info>
                {inv.assigned_to && <Info label={t("assignedTo")}>{inv.assigned_to}</Info>}
                {inv.channel && (
                  <Info label={tChannel("label")}>
                    <ChannelBadge channel={inv.channel} />
                  </Info>
                )}
                {inv.customer.address && <Info label={t("address")}>{inv.customer.address}</Info>}
                {inv.note && <Info label={t("note")}>{inv.note}</Info>}
              </dl>
            </CardContent>
          </Card>

          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-10">#</TableHead>
                  <TableHead>{t("section")}</TableHead>
                  <TableHead>{t("item")}</TableHead>
                  {showGsm && <TableHead className="text-right">{t("gsm")}</TableHead>}
                  <TableHead className="text-right">{t("quantity")}</TableHead>
                  <TableHead className="text-right">{t("unitPrice")}</TableHead>
                  <TableHead className="text-right">{t("amount")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inv.items.map((item, i) => (
                  <TableRow key={i}>
                    <TableCell className="text-muted-foreground">{i + 1}</TableCell>
                    <TableCell className="text-muted-foreground">{item.section.name}</TableCell>
                    <TableCell>{item.description}</TableCell>
                    {showGsm && (
                      <TableCell className="text-right tabular-nums">{item.gsm ?? "—"}</TableCell>
                    )}
                    <TableCell className="text-right tabular-nums">
                      {item.quantity === null ? "—" : Number(item.quantity)}
                    </TableCell>
                    <TableCell className="text-right">
                      {item.unit_price === null ? "—" : <Money value={item.unit_price} />}
                    </TableCell>
                    <TableCell className="text-right">
                      <Money value={item.line_total} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
              <TableFooter>
                <TableRow>
                  <TableCell colSpan={labelSpan} className="text-right">
                    {t("subtotal")}
                  </TableCell>
                  <TableCell className="text-right">
                    <Money value={inv.subtotal} />
                  </TableCell>
                </TableRow>
                {Number(inv.discount) > 0 && (
                  <TableRow>
                    <TableCell colSpan={labelSpan} className="text-right">
                      {t("discount")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Money value={`-${inv.discount}`} />
                    </TableCell>
                  </TableRow>
                )}
                <TableRow>
                  <TableCell colSpan={labelSpan} className="text-right font-semibold">
                    {t("total")}
                  </TableCell>
                  <TableCell className="text-right font-semibold">
                    <Money value={inv.total} />
                  </TableCell>
                </TableRow>
              </TableFooter>
            </Table>
          </Card>

          <Can permission={PERMISSIONS.INVOICE_HISTORY}>
            <MemoHistory invoiceId={inv.id} />
          </Can>
        </div>

        <div className="space-y-4">
          <Card>
            <CardContent className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("total")}</span>
                <Money value={inv.total} />
              </div>
              {hasPrevious && (
                <>
                  {inv.previous_memos.map((m) => (
                    <div key={m.id} className="flex justify-between text-sm">
                      <Link href={invoiceHref(m.id)} className="text-muted-foreground underline">
                        {t("previousDue", { memo: m.memo_no })}
                      </Link>
                      <Money value={m.carried} />
                    </div>
                  ))}
                  <div className="flex justify-between border-t pt-2 text-sm font-medium">
                    <span>{t("payable")}</span>
                    <Money value={inv.payable} />
                  </div>
                </>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">{t("paid")}</span>
                <Money value={inv.received} />
              </div>
              <div className="flex justify-between border-t pt-2 text-lg font-semibold">
                <span>{t("due")}</span>
                <Money
                  value={inv.balance}
                  className={hasDue && active ? "text-error" : undefined}
                />
              </div>
              {ownDue && (
                <div className="flex items-center justify-between gap-2 border-t pt-2 text-sm">
                  <div>
                    <div className="text-muted-foreground text-xs">
                      {t(latest ? "oldDueDate" : "paymentDueDate")}
                    </div>
                    <div className={overdue ? "text-error font-medium" : "font-medium"}>
                      {inv.payment_due_date ? formatDate(inv.payment_due_date) : t("noDueDate")}
                      {overdue && ` · ${t("overdue")}`}
                    </div>
                  </div>
                  {latest ? (
                    <Link href={invoiceHref(latest.id)} className="text-right text-xs underline">
                      {t("dateOnLatest", { memo: latest.memo_no })}
                    </Link>
                  ) : (
                    <Can permission={PERMISSIONS.INVOICE_PAY}>
                      <Button variant="outline" size="sm" onClick={() => setChangingDate(true)}>
                        <CalendarClock />
                        {t(inv.payment_due_date ? "changeDueDate" : "setDueDate")}
                      </Button>
                    </Can>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {t("payments")}
                {paymentCount > 0 && ` (${paymentCount})`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {inv.payments.length === 0 ? (
                <p className="text-muted-foreground text-sm">{t("noPayments")}</p>
              ) : (
                <ul className="divide-y">
                  {inv.payments.map((p) => (
                    <li key={p.id} className="flex items-start justify-between gap-2 py-2 text-sm">
                      <div>
                        <div>
                          {p.kind === "refund" ? t("refund") : tMethod(p.method)}
                          {p.kind === "refund" && ` · ${tMethod(p.method)}`}
                        </div>
                        <div className="text-muted-foreground text-xs">
                          {formatDateTime(p.paid_at)} · {p.received_by}
                          {p.note && ` · ${p.note}`}
                          {p.collected_on_memo !== null &&
                            p.for_memo === null &&
                            ` · ${t("collectedOn", { memo: p.collected_on_memo })}`}
                        </div>
                        {p.for_memo !== null && (
                          <div className="text-muted-foreground text-xs">
                            {t("paidOlder", { memo: p.for_memo })}
                          </div>
                        )}
                        {p.kind === "payment" && p.remaining_due !== null && (
                          <div className="text-xs">
                            {t("remainingDue")} <Money value={p.remaining_due} />
                          </div>
                        )}
                      </div>
                      <Money
                        value={p.kind === "refund" ? `-${p.amount}` : p.amount}
                        className={p.kind === "refund" ? "text-error" : undefined}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          {inv.due_date_changes.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-base">{t("dueDateHistory")}</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="divide-y">
                  {inv.due_date_changes.map((c) => (
                    <li key={c.id} className="py-2 text-sm">
                      <div>
                        {c.old_date ? formatDate(c.old_date) : t("noDueDate")} →{" "}
                        <span className="font-medium">
                          {c.new_date ? formatDate(c.new_date) : t("noDueDate")}
                        </span>
                      </div>
                      <div className="text-muted-foreground text-xs">
                        {formatDateTime(c.changed_at)} · {c.changed_by}
                      </div>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {active && <PaymentDialog invoice={inv} open={paying} onOpenChange={setPaying} />}
      {ownDue && <DueDateDialog invoice={inv} open={changingDate} onOpenChange={setChangingDate} />}
      {active && (
        <CancelInvoiceDialog invoice={inv} open={cancelling} onOpenChange={setCancelling} />
      )}
    </>
  );
}
