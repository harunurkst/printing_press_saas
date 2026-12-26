"use client";

import { Mail } from "lucide-react";
import { useTranslations } from "next-intl";

import Money from "@/components/common/Money";
import { MEMO_DETAILS } from "@/lib/constants";
import { useDateFormat } from "@/lib/dates";
import { cn } from "@/lib/utils";

import type { InvoiceDetail } from "../types";

/** A ruled line of the customer block; stays empty to fill in by hand. */
function Blank({ label, children }: { label: string; children?: string }) {
  return (
    <p className="flex w-3/4 gap-2 text-[12px]">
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
    <svg role="img" aria-label={label} viewBox="0 0 24 24" fill="currentColor" className="size-3.5">
      <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
    </svg>
  );
}

/**
 * One A5 cash memo, in the language on screen. Paper and margin are set in globals.css.
 * Every <p> carries its own text size: the site's base style gives a bare <p> 16px.
 */
export default function MemoSheet({ inv, className }: { inv: InvoiceDetail; className?: string }) {
  const { formatDate } = useDateFormat();
  const t = useTranslations("invoicing.print");
  const cancelled = inv.status === "cancelled";
  const showGsm = inv.items.some((i) => i.gsm !== null); // no empty column for non-paper work

  return (
    <article
      className={cn(
        "bg-background text-foreground mx-auto flex min-h-[210mm] w-full max-w-[148mm] flex-col p-[7mm] text-[11px] shadow-sm print:min-h-0 print:p-0 print:shadow-none",
        className,
      )}
    >
      {/* In print this is plain block flow: browsers break a stretched flex box wrongly across
          pages. The items area's minimum height puts the signature and contacts at the foot of an
          A5 sheet; a long memo runs on to the next page inside the same border. */}
      <div className="border-foreground relative flex flex-1 flex-col border-2 print:block">
        {cancelled && (
          <div
            aria-hidden
            className="text-foreground/10 pointer-events-none absolute inset-0 flex items-center justify-center text-[44px] font-bold tracking-widest uppercase"
          >
            {t("cancelled")}
          </div>
        )}

        <header className="px-4 pt-3 text-center">
          <h1 className="font-heading text-foreground text-[22px] leading-tight">
            {MEMO_DETAILS.name}
          </h1>
          <p className="text-[12px]">{MEMO_DETAILS.tagline}</p>
        </header>

        <section className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-1 px-3 pt-4">
          <p className="text-[13px] font-semibold">
            {t("proprietor")} {MEMO_DETAILS.proprietor}
          </p>
          <p className="text-right text-[12px]">
            {t("memoNo")} <span className="font-semibold tabular-nums">#{inv.memo_no}</span>
          </p>
          <p className="text-[11px]">
            {t("address")} {MEMO_DETAILS.address}
          </p>
          <p className="text-right text-[11px] tabular-nums">{MEMO_DETAILS.phones}</p>
        </section>

        <section className="px-4 pt-4">
          <h2 className="text-center font-sans text-[11px] font-normal border border-foreground rounded-md tracking-normal">
            {t("customerInfo")}
          </h2>
          <div className="mt-2 grid grid-cols-[1fr_auto] items-baseline gap-x-4 gap-y-3">
            <Blank label={t("customer")}>{inv.customer.name}</Blank>
            <p className="text-right text-[12px]">
              {t("date")} <span className="font-semibold">{formatDate(inv.date)}</span>
            </p>
            <Blank label={t("address")}>{inv.customer.address}</Blank>
            <p className="text-right text-[12px]">
              {t("mobile")}{" "}
              <span className="font-semibold tabular-nums">{inv.customer.mobile}</span>
            </p>
            {/* Always printed; with no date set it is left empty to write in by hand. */}
            <Blank label={t("deliveryDate")}>
              {inv.delivery_date ? formatDate(inv.delivery_date) : undefined}
            </Blank>
          </div>
        </section>

        <div className="flex-1 px-4 mt-3 py-2 print:min-h-[99mm]">
          <table className="w-full border-collapse">
            <thead>
              <tr className="border-y border-foreground text-left">
                <th className="w-6 py-1.5">#</th>
                <th className="py-1.5">{t("description")}</th>
                <th className="py-1.5">{t("sectionColumn")}</th>
                {showGsm && <th className="py-1.5 text-right">{t("gsm")}</th>}
                <th className="py-1.5 text-right">{t("quantity")}</th>
                <th className="py-1.5 text-right">{t("rate")}</th>
                <th className="py-1.5 text-right">{t("amount")}</th>
              </tr>
            </thead>
            <tbody>
              {inv.items.map((item, i) => (
                <tr key={i} className="border-b border-border break-inside-avoid">
                  <td className="py-1.5 print:py-1">{i + 1}</td>
                  <td className="py-1.5 print:py-1">{item.description}</td>
                  <td className="py-1.5 print:py-1">{item.section.name}</td>
                  {showGsm && (
                    <td className="py-1.5 print:py-1 text-right tabular-nums">{item.gsm ?? ""}</td>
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

          <section className="mt-3 flex justify-between gap-4 break-inside-avoid">
            <div className="max-w-[50%]">
              {inv.previous_memos.length > 0 && (
                <p className="text-[10px]">
                  <span className="text-muted-foreground">{t("previousMemos")}</span>{" "}
                  {inv.previous_memos.map((m, i) => (
                    <span key={m.id}>
                      {i > 0 && ", "}#{m.memo_no} (<Money value={m.carried} />)
                    </span>
                  ))}
                </p>
              )}
              {inv.note && (
                <p className="text-[10px]">
                  <span className="text-muted-foreground">{t("note")}</span> {inv.note}
                </p>
              )}
            </div>
            <dl className="w-44 space-y-0.5">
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
              <div className="flex justify-between border-t border-foreground pt-1 text-[12px] font-bold">
                <dt>{t("due")}</dt>
                <dd>
                  <Money value={inv.balance} />
                </dd>
              </div>
            </dl>
          </section>
        </div>

        <footer className="break-inside-avoid px-3 pt-8 pb-2">
          <p className="border-foreground w-36 border-t pt-1 text-center text-[12px]">
            {t("sellerSignature")}
          </p>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 text-[10px]">
              <Mail role="img" aria-label={t("emailLabel")} className="size-3.5" />
              {MEMO_DETAILS.email}
            </p>
            <p className="flex items-center gap-1.5 text-[10px]">
              <FacebookIcon label={t("facebookLabel")} />
              {MEMO_DETAILS.facebook}
            </p>
          </div>
        </footer>
      </div>
    </article>
  );
}
