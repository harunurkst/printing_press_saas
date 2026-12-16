// Money helpers. The server is the source of truth for every amount; these exist only to
// format values and to PREVIEW invoice totals while the user types. All math is done in
// integer cents with BigInt so the preview never shows float rounding errors.

const MONEY_RE = /^\d+(\.\d{1,2})?$/;
const QUANTITY_RE = /^\d+(\.\d{1,3})?$/;

function toScaled(input: string, re: RegExp, decimals: number): bigint | null {
  const value = input.trim();
  if (!re.test(value)) return null;
  const [whole = "0", fraction = ""] = value.split(".");
  return BigInt(whole + fraction.padEnd(decimals, "0"));
}

/** "12.5" -> 1250n. Null for anything that isn't a non-negative amount with <= 2 decimals. */
export function toCents(input: string): bigint | null {
  return toScaled(input, MONEY_RE, 2);
}

/** "1.5" -> 1500n (thousandths). Null for invalid input. */
function toMilli(input: string): bigint | null {
  return toScaled(input, QUANTITY_RE, 3);
}

/** quantity x unit price, rounded half up to the cent (matches the server's ROUND_HALF_UP). */
export function lineTotal(quantity: string, unitPrice: string): bigint | null {
  const qty = toMilli(quantity);
  const price = toCents(unitPrice);
  if (qty === null || price === null) return null;
  return (qty * price + 500n) / 1000n;
}

export type PricedLine = {
  quantity: string;
  unitPrice: string;
  /** "total": the price is typed into `amount` instead of worked out from quantity x rate. */
  priceMode?: "rate" | "total";
  amount?: string;
};

export function itemTotal(item: PricedLine): bigint | null {
  return item.priceMode === "total"
    ? toCents(item.amount ?? "")
    : lineTotal(item.quantity, item.unitPrice);
}

export type InvoiceTotals = { subtotal: bigint; total: bigint; due: bigint };

/** Preview of the totals the server will compute. Invalid/blank values count as zero. */
export function invoiceTotals(
  items: readonly PricedLine[],
  discount: string,
  advance: string,
): InvoiceTotals {
  const subtotal = items.reduce((sum, i) => sum + (itemTotal(i) ?? 0n), 0n);
  const total = subtotal - (toCents(discount) ?? 0n);
  return { subtotal, total, due: total - (toCents(advance) ?? 0n) };
}

const formatter = new Intl.NumberFormat("en-IN", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Cents -> "150.50" (also for sending a previewed amount back into a form field). */
export function centsToAmount(cents: bigint): string {
  const negative = cents < 0n;
  const abs = negative ? -cents : cents;
  const whole = abs / 100n;
  const fraction = (abs % 100n).toString().padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${fraction}`;
}

/** Server amount, possibly negative ("-150.50"), -> sign and absolute cents. */
function parseSigned(text: string): { negative: boolean; cents: bigint } {
  const value = text.trim();
  const negative = value.startsWith("-");
  return { negative, cents: toCents(negative ? value.slice(1) : value) ?? 0n };
}

/** -1, 0 or 1 for a server amount: for "has due?" checks and coloring, without floats. */
export function moneySign(value: string): -1 | 0 | 1 {
  const { negative, cents } = parseSigned(value);
  if (cents === 0n) return 0;
  return negative ? -1 : 1;
}

/** "1234567.5" or 123456750n (cents) -> "৳12,34,567.50" (Bangladeshi lakh grouping). */
export function formatMoney(value: string | bigint): string {
  const { negative, cents } = parseSigned(typeof value === "bigint" ? centsToAmount(value) : value);
  // Format whole and fraction separately so huge values never pass through a float.
  const whole = formatter.format(Number(cents / 100n)).split(".")[0];
  const fraction = (cents % 100n).toString().padStart(2, "0");
  return `${negative && cents !== 0n ? "-" : ""}৳${whole}.${fraction}`;
}

/** Server quantity ("12.500", "-2.500") -> "12.5", with lakh grouping and no float math. */
export function formatQuantity(value: string): string {
  const text = value.trim();
  const negative = text.startsWith("-");
  const [whole = "0", fraction = ""] = (negative ? text.slice(1) : text).split(".");
  const digits = fraction.replace(/0+$/, "");
  const isZero = /^0*$/.test(whole) && digits === "";
  const grouped = formatter.format(BigInt(whole || "0")).split(".")[0];
  return `${negative && !isZero ? "-" : ""}${grouped}${digits ? `.${digits}` : ""}`;
}
