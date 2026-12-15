"use client";

import { ArrowLeft, Mail, Printer } from "lucide-react";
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

/** A labelled line of the customer block; stays an empty ruled line to fill in by hand. */
function Blank({ label, children }: { label: string; children?: string }) {
  return (
    <div className="flex gap-2">
      <dt className="shrink-0">{label}</dt>
      <dd className="border-muted-foreground flex-1 border-b border-dotted font-semibold">
        {children}
      </dd>
    </div>
  );
}

// lucide-react has no brand icons.
function FacebookIcon({ label }: { label: string }) {
  return (
    <svg role="img" aria-label={label} viewBox="0 0 24 24" fill="currentColor" className="size-4">
      <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
    </svg>
  );
}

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
    <div className="bg-muted/40 min-h-svh print:min-h-0 print:bg-background">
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

      <article className="bg-background text-foreground mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col p-[10mm] text-[13px] shadow-sm print:min-h-0 print:p-0 print:shadow-none">
        {/* In print this is plain block flow: browsers break a stretched flex box wrongly across
            pages. The items area's minimum height puts the signature and contacts at the foot of an
            A4 sheet; a long memo runs on to the next page inside the same border. */}
        <div className="border-foreground relative flex flex-1 flex-col rounded-2xl border-2 print:block">
          {cancelled && (
            <div
              aria-hidden
              className="text-foreground/10 pointer-events-none absolute inset-0 flex items-center justify-center text-[64px] font-bold tracking-widest uppercase"
            >
              {t("cancelled")}
            </div>
          )}

          <header className="border-foreground border-b-2 px-5 py-3 text-center">
            <h1 className="font-heading text-foreground text-[28px] leading-tight">
              {organization.name}
            </h1>
            {organization.tagline && <p className="text-foreground">{organization.tagline}</p>}
          </header>

          <section className="border-foreground flex items-start justify-between gap-6 border-b-2 px-5 py-3">
            <div>
              {organization.proprietor && (
                <p className="text-foreground text-[16px] font-semibold">
                  {t("proprietor")} {organization.proprietor}
                </p>
              )}
              {organization.address && (
                <p className="text-foreground mt-1 text-[12px] whitespace-pre-line">
                  {t("address")} {organization.address}
                </p>
              )}
            </div>
            <div className="shrink-0 text-right">
              <p className="text-foreground">
                {t("memoNo")} <span className="font-semibold tabular-nums">#{inv.memo_no}</span>
              </p>
              {inv.delivery_date && (
                <p className="text-foreground">
                  {t("deliveryDate")} {formatDate(inv.delivery_date)}
                </p>
              )}
              {organization.phone && (
                <p className="text-foreground mt-1 max-w-[95mm] text-[12px] tabular-nums">
                  {organization.phone}
                </p>
              )}
            </div>
          </section>

          <section className="border-foreground border-b-2 px-5 py-3">
            <h2 className="text-muted-foreground text-center font-sans text-[12px] font-medium tracking-normal">
              {t("customerInfo")}
            </h2>
            <dl className="mt-2 grid grid-cols-2 gap-x-8 gap-y-3">
              <Blank label={t("customer")}>{inv.customer.name}</Blank>
              <Blank label={t("date")}>{formatDate(inv.date)}</Blank>
              <Blank label={t("address")}>{inv.customer.address}</Blank>
              <Blank label={t("mobile")}>{inv.customer.mobile}</Blank>
            </dl>
          </section>

          <div className="flex-1 px-5 py-3 print:min-h-[168mm]">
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
                    <td className="py-1.5 print:py-1">{i + 1}</td>
                    <td className="py-1.5 print:py-1">{item.description}</td>
                    <td className="py-1.5 print:py-1">{item.section.name}</td>
                    {showGsm && (
                      <td className="py-1.5 print:py-1 text-right tabular-nums">
                        {item.gsm ?? ""}
                      </td>
                    )}
                    <td className="py-1.5 print:py-1 text-right tabular-nums">
                      {Number(item.quantity)}
                    </td>
                    <td className="py-1.5 print:py-1 text-right">
                      <Money value={item.unit_price} />
                    </td>
                    <td className="py-1.5 print:py-1 text-right">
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
          </div>

          <footer className="border-foreground break-inside-avoid border-t-2 px-5 pt-10 pb-3 text-[12px]">
            <p className="border-foreground w-48 border-t pt-1 text-center">
              {t("sellerSignature")}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              {organization.email && (
                <p className="text-foreground flex items-center gap-1.5 text-[12px]">
                  <Mail role="img" aria-label={t("emailLabel")} className="size-4" />
                  {organization.email}
                </p>
              )}
              {organization.facebook && (
                <p className="text-foreground ml-auto flex items-center gap-1.5 text-[12px]">
                  <FacebookIcon label={t("facebookLabel")} />
                  {organization.facebook}
                </p>
              )}
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
