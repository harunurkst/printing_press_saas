"use client";

import { ArrowLeft, Mail, Printer } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect } from "react";

import LocaleSwitcher from "@/components/layout/LocaleSwitcher";
import Money from "@/components/common/Money";
import ErrorState from "@/components/feedback/ErrorState";
import FullPageLoader from "@/components/feedback/FullPageLoader";
import { Button } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { MEMO_DETAILS } from "@/lib/constants";
import { useDateFormat } from "@/lib/dates";
import { invoiceHref } from "@/features/invoicing/links";

import { useInvoice } from "../hooks/queries";
import { useIdParam } from "../hooks/useIdParam";

/** A ruled line of the customer block; stays empty to fill in by hand. */
function Blank({ label, children }: { label: string; children?: string }) {
  return (
    <p className="flex w-3/4 gap-2">
      <span className="shrink-0">{label}</span>
      <span className="border-muted-foreground flex-1 border-b border-dotted font-semibold">
        {children}
      </span>
    </p>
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

/** A4 cash memo, in the language on screen. The print button opens the print dialog. */
export default function InvoicePrint() {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.print");
  const id = useIdParam();
  const query = useInvoice(id);
  const memo = query.data;
  const fileName = memo && t("fileName", { memo: memo.memo_no, name: memo.customer.name });

  // Browsers name a saved PDF after the page title.
  useEffect(() => {
    if (fileName) document.title = fileName;
  }, [fileName]);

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
        <div className="flex items-center gap-2">
          <LocaleSwitcher />
          <Button onClick={() => window.print()}>
            <Printer />
            {t("print")}
          </Button>
        </div>
      </div>

      <article className="bg-background text-foreground mx-auto flex min-h-[297mm] w-full max-w-[210mm] flex-col p-[10mm] text-[13px] shadow-sm print:min-h-0 print:p-0 print:shadow-none">
        {/* In print this is plain block flow: browsers break a stretched flex box wrongly across
            pages. The items area's minimum height puts the signature and contacts at the foot of an
            A4 sheet; a long memo runs on to the next page inside the same border. */}
        <div className="border-foreground relative flex flex-1 flex-col border-2 print:block">
          {cancelled && (
            <div
              aria-hidden
              className="text-foreground/10 pointer-events-none absolute inset-0 flex items-center justify-center text-[64px] font-bold tracking-widest uppercase"
            >
              {t("cancelled")}
            </div>
          )}

          <header className="px-5 pt-4 text-center">
            <h1 className="font-heading text-foreground text-[28px] leading-tight">
              {MEMO_DETAILS.name}
            </h1>
            <p className="text-[16px]">{MEMO_DETAILS.tagline}</p>
          </header>

          <section className="grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-2 px-3 pt-6">
            <p className="text-[18px] font-semibold">
              {t("proprietor")} {MEMO_DETAILS.proprietor}
            </p>
            <p className="text-right text-[15px]">
              {t("memoNo")} <span className="font-semibold tabular-nums">#{inv.memo_no}</span>
            </p>
            <p>
              {t("address")} {MEMO_DETAILS.address}
            </p>
            <p className="text-right tabular-nums">{MEMO_DETAILS.phones}</p>
          </section>

          <section className="px-5 pt-6 text-[15px]">
            <h2 className="text-center font-sans text-[13px] font-normal border border-foreground rounded-md tracking-normal">
              {t("customerInfo")}
            </h2>
            <div className="mt-3 grid grid-cols-[1fr_auto] items-baseline gap-x-6 gap-y-5">
              <Blank label={t("customer")}>{inv.customer.name}</Blank>
              <p className="text-right">
                {t("date")} <span className="font-semibold">{formatDate(inv.date)}</span>
              </p>
              <Blank label={t("address")}>{inv.customer.address}</Blank>
              <p className="text-right">
                {t("mobile")}{" "}
                <span className="font-semibold tabular-nums">{inv.customer.mobile}</span>
              </p>
              {/* Always printed; with no date set it is left empty to write in by hand. */}
              <p className="col-start-2 text-right">
                {t("deliveryDate")}{" "}
                <span className="border-muted-foreground inline-block min-w-24 border-b border-dotted font-semibold">
                  {inv.delivery_date ? formatDate(inv.delivery_date) : "\u00a0"}
                </span>
              </p>
            </div>
          </section>

          <div className="flex-1 px-5 mt-4 py-3 print:min-h-[148mm]">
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
                      {item.quantity === null ? "" : Number(item.quantity)}
                    </td>
                    <td className="py-1.5 print:py-1 text-right">
                      {item.unit_price !== null && <Money value={item.unit_price} />}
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
                {inv.previous_memos.length > 0 && (
                  <p>
                    <span className="text-muted-foreground">{t("previousMemos")}</span>{" "}
                    {inv.previous_memos.map((m, i) => (
                      <span key={m.id}>
                        {i > 0 && ", "}#{m.memo_no} (<Money value={m.carried} />)
                      </span>
                    ))}
                  </p>
                )}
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
                {inv.previous_memos.length > 0 && (
                  <>
                    <div className="flex justify-between">
                      <dt>{t("previousDue")}</dt>
                      <dd>
                        <Money value={inv.previous_due} />
                      </dd>
                    </div>
                    <div className="flex justify-between border-t border-foreground pt-1 font-semibold">
                      <dt>{t("payable")}</dt>
                      <dd>
                        <Money value={inv.payable} />
                      </dd>
                    </div>
                  </>
                )}
                <div className="flex justify-between">
                  <dt>{t("paid")}</dt>
                  <dd>
                    <Money value={inv.received} />
                  </dd>
                </div>
                <div className="flex justify-between border-t border-foreground pt-1 text-[15px] font-bold">
                  <dt>{t("due")}</dt>
                  <dd>
                    <Money value={inv.balance} />
                  </dd>
                </div>
              </dl>
            </section>
          </div>

          <footer className="break-inside-avoid px-3 pt-10 pb-3 text-[12px]">
            <p className="border-foreground w-48 border-t pt-1 text-center text-[15px]">
              {t("sellerSignature")}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5">
                <Mail role="img" aria-label={t("emailLabel")} className="size-4" />
                {MEMO_DETAILS.email}
              </p>
              <p className="flex items-center gap-1.5">
                <FacebookIcon label={t("facebookLabel")} />
                {MEMO_DETAILS.facebook}
              </p>
            </div>
          </footer>
        </div>
      </article>
    </div>
  );
}
