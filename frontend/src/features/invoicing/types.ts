// Shapes of the invoicing API (backend invoicing/serializers.py). Money is a decimal string.

export const PAYMENT_METHODS = ["cash", "bkash", "nagad", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type InvoiceStatus = "active" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid" | "cancelled";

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
  section_name: string;
  total: string;
  paid: string;
  due: string;
  payment_status: PaymentStatus;
  status: InvoiceStatus;
};

export type InvoiceItem = {
  description: string;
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
  section: { id: number; name: string };
  items: InvoiceItem[];
  subtotal: string;
  discount: string;
  total: string;
  paid: string;
  due: string;
  payment_status: PaymentStatus;
  payments: Payment[];
  status: InvoiceStatus;
  note: string;
  cancel_reason: string;
  cancelled_at: string | null;
  cancelled_by: string | null;
  created_by: string;
  created_at: string;
};

export type InvoiceItemInput = {
  description: string;
  gsm: number | null;
  quantity: string;
  unit_price: string;
};

export type InvoiceCreateInput = {
  customer: { mobile: string; name: string; address: string };
  section: number;
  date?: string;
  items: InvoiceItemInput[];
  discount: string;
  note: string;
  advance_amount: string;
  advance_method: PaymentMethod;
};

export type InvoiceUpdateInput = {
  section: number;
  date: string;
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
  has_due?: boolean;
  date_from?: string;
  date_to?: string;
  section?: number;
  customer?: number;
};
