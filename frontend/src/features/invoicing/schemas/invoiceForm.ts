import { z } from "zod";

import { invoiceTotals, toCents } from "@/lib/money";
import { amountField, isoDateField, mobileField, positiveQuantityField } from "@/lib/validation";
import type { ServerFieldMap } from "@/lib/forms";

import {
  CHANNELS,
  PAYMENT_METHODS,
  type InvoiceCreateInput,
  type InvoiceDetail,
  type InvoiceUpdateInput,
} from "../types";

// Messages are translation keys under `forms.` (see FieldErrorText).
const optionalAmount = z.union([z.literal(""), amountField]);

// "" = not set. ISO dates compare correctly as strings.
const optionalDate = z.union([z.literal(""), isoDateField], { error: "validation.date" });

const itemFields = z.object({
  section: z.string().min(1, { error: "validation.section" }),
  description: z.string().trim().min(1, { error: "validation.required" }).max(255),
  // Paper weight; optional because not every line is paper. Whole number 1..32767 (API limit).
  gsm: z
    .string()
    .trim()
    .refine((v) => v === "" || (/^\d{1,5}$/.test(v) && Number(v) >= 1 && Number(v) <= 32767), {
      error: "validation.gsm",
    }),
  priceMode: z.enum(["rate", "total"]),
  quantity: z.string().trim(),
  unitPrice: z.string().trim(),
  /** The typed price, used when priceMode is "total". */
  amount: z.string().trim(),
});

// Which fields must be filled in depends on how the line is priced. `when` makes this run even
// if another field of the line is invalid, so every problem shows at once.
export const itemSchema = itemFields.superRefine(
  (v, ctx) => {
    const check = (field: "quantity" | "unitPrice" | "amount", rule: z.ZodType) => {
      const message = rule.safeParse(v[field]).error?.issues[0]?.message;
      if (message) ctx.addIssue({ code: "custom", path: [field], message });
    };
    if (v.priceMode === "total") {
      check("amount", amountField);
      if (v.quantity) check("quantity", positiveQuantityField);
    } else {
      check("quantity", positiveQuantityField);
      check("unitPrice", amountField);
    }
  },
  { when: () => true },
);

/** `previousDueCents`: the customer's older unpaid memos, which an advance may also pay. */
export const makeInvoiceFormSchema = (previousDueCents: bigint) =>
  z
    .object({
      mobile: mobileField,
      name: z.string().trim().max(200),
      address: z.string().trim().max(1000),
      date: isoDateField,
      deliveryDate: optionalDate,
      paymentDueDate: optionalDate,
      items: z.array(itemSchema).min(1, { error: "validation.items" }).max(100),
      discount: optionalAmount,
      advance: optionalAmount,
      advanceMethod: z.enum(PAYMENT_METHODS),
      note: z.string().max(2000),
      assignedTo: z.string().trim().max(100),
      channel: z.union([z.literal(""), z.enum(CHANNELS)]),
    })
    .superRefine((v, ctx) => {
      for (const field of ["deliveryDate", "paymentDueDate"] as const) {
        if (v[field] && v[field] < v.date) {
          ctx.addIssue({ code: "custom", path: [field], message: "validation.beforeMemoDate" });
        }
      }
      const { subtotal, total } = invoiceTotals(v.items, v.discount, v.advance);
      if ((toCents(v.discount) ?? 0n) > subtotal) {
        ctx.addIssue({ code: "custom", path: ["discount"], message: "validation.discountTooHigh" });
      }
      if ((toCents(v.advance) ?? 0n) > total + previousDueCents) {
        ctx.addIssue({ code: "custom", path: ["advance"], message: "validation.advanceTooHigh" });
      }
    });

export const invoiceFormSchema = makeInvoiceFormSchema(0n);

export type InvoiceFormValues = z.infer<typeof invoiceFormSchema>;
export type InvoiceItemValues = z.infer<typeof itemSchema>;

export const INVOICE_FORM_FIELDS = Object.keys(invoiceFormSchema.shape);

/** A blank line. New lines usually take the previous line's section (see InvoiceItemsEditor). */
export const EMPTY_ITEM: InvoiceItemValues = {
  section: "",
  description: "",
  gsm: "",
  priceMode: "rate",
  quantity: "1",
  unitPrice: "",
  amount: "",
};

/** API error keys -> form fields. */
export const INVOICE_SERVER_FIELDS: ServerFieldMap = {
  "customer.mobile": "mobile",
  "customer.name": "name",
  "customer.address": "address",
  "items.*.unit_price": "items.*.unitPrice",
  "items.*.line_total": "items.*.amount",
  delivery_date: "deliveryDate",
  assigned_to: "assignedTo",
  payment_due_date: "paymentDueDate",
  advance_amount: "advance",
  advance_method: "advanceMethod",
};

const orZero = (v: string) => v.trim() || "0";

function itemsToApi(items: InvoiceItemValues[]) {
  return items.map((i) => ({
    section: Number(i.section),
    description: i.description.trim(),
    gsm: i.gsm.trim() ? Number(i.gsm) : null,
    ...(i.priceMode === "total"
      ? { quantity: i.quantity.trim() || null, unit_price: null, line_total: i.amount.trim() }
      : { quantity: i.quantity.trim(), unit_price: i.unitPrice.trim() }),
  }));
}

function promisedDates(v: InvoiceFormValues) {
  return { delivery_date: v.deliveryDate || null, payment_due_date: v.paymentDueDate || null };
}

export function toCreateInput(v: InvoiceFormValues): InvoiceCreateInput {
  return {
    customer: { mobile: v.mobile, name: v.name, address: v.address },
    date: v.date,
    ...promisedDates(v),
    items: itemsToApi(v.items),
    discount: orZero(v.discount),
    note: v.note,
    assigned_to: v.assignedTo,
    channel: v.channel,
    advance_amount: orZero(v.advance),
    advance_method: v.advanceMethod,
  };
}

export function toUpdateInput(v: InvoiceFormValues): InvoiceUpdateInput {
  return {
    date: v.date,
    ...promisedDates(v),
    items: itemsToApi(v.items),
    discount: orZero(v.discount),
    note: v.note,
    assigned_to: v.assignedTo,
    channel: v.channel,
  };
}

/** Drops trailing zeros the API adds ("2.000" -> "2", "250.00" -> "250") for editing. */
function trimDecimal(value: string): string {
  return value.includes(".") ? value.replace(/\.?0+$/, "") : value;
}

export function fromInvoice(invoice: InvoiceDetail): InvoiceFormValues {
  return {
    mobile: invoice.customer.mobile,
    name: invoice.customer.name,
    address: invoice.customer.address,
    date: invoice.date,
    deliveryDate: invoice.delivery_date ?? "",
    paymentDueDate: invoice.payment_due_date ?? "",
    items: invoice.items.map((i) => ({
      section: String(i.section.id),
      description: i.description,
      gsm: i.gsm === null ? "" : String(i.gsm),
      priceMode: i.unit_price === null ? ("total" as const) : ("rate" as const),
      quantity: trimDecimal(i.quantity ?? ""),
      unitPrice: trimDecimal(i.unit_price ?? ""),
      amount: i.unit_price === null ? trimDecimal(i.line_total) : "",
    })),
    discount: trimDecimal(invoice.discount),
    advance: "",
    advanceMethod: "cash",
    note: invoice.note,
    assignedTo: invoice.assigned_to,
    channel: invoice.channel,
  };
}
