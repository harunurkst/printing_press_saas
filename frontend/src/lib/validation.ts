import { z } from "zod";

import { normalizeMobile } from "@/lib/mobile";
import { toCents } from "@/lib/money";

// Zod fields shared by forms. Messages are translation keys under `forms.` (FieldErrorText).
// Amounts are checked with the same parser as the totals preview (lib/money.ts).

/** "250" or "250.50": a non-negative amount with at most 2 decimals. */
export const amountField = z
  .string()
  .trim()
  .refine((v) => toCents(v) !== null, { error: "validation.amount" });

/** An amount above zero. */
export const positiveAmountField = amountField.refine((v) => (toCents(v) ?? 0n) > 0n, {
  error: "validation.amountPositive",
});

/** "YYYY-MM-DD", as DateInput gives it once a full DD/MM/YYYY date is typed. */
export const isoDateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, { error: "validation.date" });

/** A Bangladeshi mobile in any common spelling (normalized by the server). */
export const mobileField = z
  .string()
  .refine((v) => normalizeMobile(v) !== null, { error: "validation.mobile" });

/** "12" or "2.125": a non-negative quantity with at most 3 decimals (stock may be fractional). */
export const quantityField = z
  .string()
  .trim()
  .regex(/^\d+(\.\d{1,3})?$/, { error: "validation.quantity" });

/** A quantity above zero. */
export const positiveQuantityField = quantityField.refine((v) => /[1-9]/.test(v), {
  error: "validation.quantity",
});
