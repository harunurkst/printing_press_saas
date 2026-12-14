// Shapes of the invoicing API (backend invoicing/serializers.py). Money is a decimal string.

export const PAYMENT_METHODS = ["cash", "bkash", "nagad", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type InvoiceStatus = "active" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid" | "cancelled";

/** Where the job is in the press; separate from InvoiceStatus (money). */
export const ORDER_STATUSES = ["pending", "working", "ready", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export type Section = { id: number; name: string; is_active: boolean };

export type Customer = {
  id: number;
  mobile: string;
  name: string;
  address: string;
  created_at: string;
};

export type CustomerDetail = Customer & { total_due: string };

export type InvoiceListItem = {
  id: number;
  memo_no: number;
  date: string;
  customer_name: string;
  customer_mobile: string;
  /** Section names of the memo's lines, each once, in line order. */
  sections: string[];
  total: string;
  paid: string;
  due: string;
  payment_status: PaymentStatus;
  status: InvoiceStatus;
  order_status: OrderStatus;
  /** Promised dates (YYYY-MM-DD); null when not set. */
  delivery_date: string | null;
  payment_due_date: string | null;
};

export type InvoiceItem = {
  description: string;
  section: { id: number; name: string };
  /** Paper weight; null when the line isn't paper. */
  gsm: number | null;
  quantity: string;
  unit_price: string;
  line_total: string;
};

export type Payment = {
  id: number;
  kind: "payment" | "refund";
  amount: string;
  method: PaymentMethod;
  paid_at: string;
  note: string;
  received_by: string;
};

export type InvoiceDetail = {
  id: number;
  memo_no: number;
  date: string;
  customer: { id: number; mobile: string; name: string; address: string };
  sections: string[];
  items: InvoiceItem[];
  subtotal: string;
  discount: string;
  total: string;
  paid: string;
  due: string;
  payment_status: PaymentStatus;
  payments: Payment[];
  status: InvoiceStatus;
  order_status: OrderStatus;
  delivery_date: string | null;
  payment_due_date: string | null;
  note: string;
  cancel_reason: string;
  cancelled_at: string | null;
  cancelled_by: string | null;
  created_by: string;
  created_at: string;
};

export type InvoiceItemInput = {
  section: number;
  description: string;
  gsm: number | null;
  quantity: string;
  unit_price: string;
};

export type InvoiceCreateInput = {
  customer: { mobile: string; name: string; address: string };
  date?: string;
  delivery_date: string | null;
  payment_due_date: string | null;
  items: InvoiceItemInput[];
  discount: string;
  note: string;
  advance_amount: string;
  advance_method: PaymentMethod;
};

export type InvoiceUpdateInput = {
  date: string;
  delivery_date: string | null;
  payment_due_date: string | null;
  items: InvoiceItemInput[];
  discount: string;
  note: string;
};

export type InvoiceFilters = {
  page?: number;
  /** Search box: memo number, any part of the mobile, or customer name. */
  q?: string;
  mobile?: string;
  memo_no?: string;
  status?: InvoiceStatus | "";
  order_status?: OrderStatus | "";
  has_due?: boolean;
  date_from?: string;
  date_to?: string;
  section?: number;
  customer?: number;
};
