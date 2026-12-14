"use client";

import { ArrowLeft, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import Money from "@/components/common/Money";
import ErrorState from "@/components/feedback/ErrorState";
import FullPageLoader from "@/components/feedback/FullPageLoader";
import { Button } from "@/components/ui/button";
import { useSession } from "@/features/auth/components/SessionContext";
import { Link } from "@/i18n/navigation";
import { useDateFormat } from "@/lib/dates";
import { moneySign } from "@/lib/money";
import { invoiceHref } from "@/features/invoicing/links";

import { useInvoice } from "../hooks/queries";
import { useIdParam } from "../hooks/useIdParam";

/** A4 cash memo. Opens the print dialog automatically once the memo has loaded. */
export default function InvoicePrint() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.print");
  const id = useIdParam();
  const { organization } = useSession();
  const query = useInvoice(id);
  const printed = useRef(false);

  useEffect(() => {
    if (query.data && !printed.current) {
      printed.current = true;
      // Let fonts and layout settle before opening the dialog.
      const timer = window.setTimeout(() => window.print(), 300);
      return () => window.clearTimeout(timer);
    }
  }, [query.data]);

  if (query.isPending) return <FullPageLoader />;
  if (query.isError) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;

  const inv = query.data;
  const cancelled = inv.status === "cancelled";
  const showGsm = inv.items.some((i) => i.gsm !== null); // no empty column for non-paper work

  return (
    <div className="bg-muted/40 min-h-svh print:bg-background">
      <div className="mx-auto flex max-w-[210mm] items-center justify-between gap-2 p-4 print:hidden">
        <Button variant="ghost" asChild>
          <Link href={invoiceHref(inv.id)}>
            <ArrowLeft />
            {t("back")}
          </Link>
        </Button>
        <Button onClick={() => window.print()}>
          <Printer />
          {t("print")}
        </Button>
      </div>

      <article className="relative mx-auto min-h-[297mm] w-full max-w-[210mm] bg-background p-[14mm] text-[13px] text-foreground shadow-sm print:min-h-0 print:p-0 print:shadow-none">
        {cancelled && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 flex items-center justify-center text-[64px] font-bold tracking-widest text-foreground/10 uppercase"
          >
            {t("cancelled")}
          </div>
        )}

        <header className="flex items-start justify-between border-b-2 border-foreground pb-4">
          <div>
            <h1 className="font-heading text-[26px] leading-tight text-foreground">
              {organization.name}
            </h1>
            {organization.address && (
              <p className="mt-1 text-[12px] whitespace-pre-line text-foreground">
                {organization.address}
              </p>
            )}
            {organization.phone && (
              <p className="text-[12px] text-foreground">
                {t("phone", { phone: organization.phone })}
              </p>
            )}
          </div>
          <div className="text-right">
            <p className="text-[18px] font-bold tracking-wide uppercase">{t("cashMemo")}</p>
            <p className="mt-1">
              {t("memoNo")} <span className="font-semibold tabular-nums">#{inv.memo_no}</span>
            </p>
            <p>
              {t("date")} {formatDate(inv.date)}
            </p>
          </div>
        </header>

        <section className="grid grid-cols-[1fr_auto] gap-x-8 gap-y-1 py-4">
          <p>
            <span className="text-muted-foreground">{t("customer")}</span>{" "}
            <span className="font-semibold">{inv.customer.name}</span>
          </p>
          <p>
            {inv.delivery_date && (
              <>
                <span className="text-muted-foreground">{t("deliveryDate")}</span>{" "}
                {formatDate(inv.delivery_date)}
              </>
            )}
          </p>
          <p>
            <span className="text-muted-foreground">{t("mobile")}</span>{" "}
            <span className="tabular-nums">{inv.customer.mobile}</span>
          </p>
          <p />
          {inv.customer.address && (
            <p className="col-span-2">
              <span className="text-muted-foreground">{t("address")}</span> {inv.customer.address}
            </p>
          )}
        </section>

        <table className="w-full border-collapse">
          <thead>
            <tr className="border-y border-foreground text-left">
              <th className="w-10 py-2">#</th>
              <th className="py-2">{t("description")}</th>
              <th className="py-2">{t("sectionColumn")}</th>
              {showGsm && <th className="py-2 text-right">{t("gsm")}</th>}
              <th className="py-2 text-right">{t("quantity")}</th>
              <th className="py-2 text-right">{t("rate")}</th>
              <th className="py-2 text-right">{t("amount")}</th>
            </tr>
          </thead>
          <tbody>
            {inv.items.map((item, i) => (
              <tr key={i} className="border-b border-border break-inside-avoid">
                <td className="py-1.5">{i + 1}</td>
                <td className="py-1.5">{item.description}</td>
                <td className="py-1.5">{item.section.name}</td>
                {showGsm && <td className="py-1.5 text-right tabular-nums">{item.gsm ?? ""}</td>}
                <td className="py-1.5 text-right tabular-nums">{Number(item.quantity)}</td>
                <td className="py-1.5 text-right">
                  <Money value={item.unit_price} />
                </td>
                <td className="py-1.5 text-right">
                  <Money value={item.line_total} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className="mt-4 flex justify-between gap-8 break-inside-avoid">
          <div className="max-w-[55%] text-[12px]">
            {inv.note && (
              <p>
                <span className="text-muted-foreground">{t("note")}</span> {inv.note}
              </p>
            )}
          </div>
          <dl className="w-64 space-y-1">
            <div className="flex justify-between">
              <dt>{t("subtotal")}</dt>
              <dd>
                <Money value={inv.subtotal} />
              </dd>
            </div>
            {Number(inv.discount) > 0 && (
              <div className="flex justify-between">
                <dt>{t("discount")}</dt>
                <dd>
                  <Money value={`-${inv.discount}`} />
                </dd>
              </div>
            )}
            <div className="flex justify-between border-t border-foreground pt-1 font-semibold">
              <dt>{t("total")}</dt>
              <dd>
                <Money value={inv.total} />
              </dd>
            </div>
            <div className="flex justify-between">
              <dt>{t("paid")}</dt>
              <dd>
                <Money value={inv.paid} />
              </dd>
            </div>
            <div className="flex justify-between border-t border-foreground pt-1 text-[15px] font-bold">
              <dt>{t("due")}</dt>
              <dd>
                <Money value={inv.due} />
              </dd>
            </div>
            {inv.payment_due_date && moneySign(inv.due) > 0 && (
              <p className="text-right text-[12px]">
                {t("paymentDueDate", { date: formatDate(inv.payment_due_date) })}
              </p>
            )}
          </dl>
        </section>

        <footer className="mt-20 flex justify-between text-[12px] break-inside-avoid">
          <p className="w-48 border-t border-foreground pt-1 text-center">
            {t("customerSignature")}
          </p>
          <p className="w-48 border-t border-foreground pt-1 text-center">
            {t("authorizedSignature")}
          </p>
        </footer>
        <p className="mt-6 text-center text-[11px] text-muted-foreground">{t("thanks")}</p>
      </article>
    </div>
  );
}
