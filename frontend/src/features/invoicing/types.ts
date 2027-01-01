// Shapes of the invoicing API (backend invoicing/serializers.py). Money is a decimal string.

export const PAYMENT_METHODS = ["cash", "bkash", "nagad", "bank"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export type InvoiceStatus = "active" | "cancelled";
export type PaymentStatus = "unpaid" | "partial" | "paid" | "cancelled";

/** Where the job is in the press; separate from InvoiceStatus (money). */
export const ORDER_STATUSES = ["pending", "working", "ready", "delivered"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** How the order came in; "" = not chosen. */
export const CHANNELS = ["online", "offline"] as const;
export type Channel = (typeof CHANNELS)[number];

export type Section = { id: number; name: string; is_active: boolean };

export type Customer = {
  id: number;
  mobile: string;
  name: string;
  address: string;
  created_at: string;
};

/** An unpaid memo, which the customer's next memo carries forward. */
export type OpenMemo = { id: number; memo_no: number; date: string; due: string };

/** An older memo shown on a newer one: what it brought forward and what is still unpaid. */
export type PreviousMemo = OpenMemo & { carried: string };

export type CustomerDetail = Customer & { total_due: string; open_memos: OpenMemo[] };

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
  assigned_to: string;
  channel: Channel | "";
};

export type InvoiceItem = {
  description: string;
  section: { id: number; name: string };
  /** Paper weight; null when the line isn't paper. */
  gsm: number | null;
  /** Null when the price was typed in and no quantity given. */
  quantity: string | null;
  /** Null when the price was typed in rather than quantity x rate. */
  unit_price: string | null;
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
  /** Set when the money was taken on a newer memo and paid off this one. */
  collected_on_memo: number | null;
  /** Set when the money was taken on this memo but paid off an older one. */
  for_memo: number | null;
  /** This memo's due after the payment; null when it went to an older memo. */
  remaining_due: string | null;
};

/** One change of the promised payment date. */
export type DueDateChange = {
  id: number;
  old_date: string | null;
  new_date: string | null;
  changed_at: string;
  changed_by: string;
};

/** A customer who owes money, dated by their latest unpaid memo. */
export type PaymentReminder = {
  id: number;
  memo_no: number;
  customer_id: number;
  customer_name: string;
  customer_mobile: string;
  payment_due_date: string | null;
  /** Everything the customer owes, older memos included. */
  customer_due: string;
  order_status: OrderStatus;
};

/** A job promised for delivery (GET /invoices/deliveries/). */
export type DeliveryReminder = {
  id: number;
  memo_no: number;
  /** The memo's own date. */
  date: string;
  customer_id: number;
  customer_name: string;
  customer_mobile: string;
  delivery_date: string;
  order_status: OrderStatus;
  assigned_to: string;
};

/** Without dates: overdue and the next 3 days. Without a status: every job not delivered. */
export type DeliveryFilters = {
  page?: number;
  date_from?: string;
  date_to?: string;
  order_status?: OrderStatus;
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
  due_date_changes: DueDateChange[];
  /** The customer's newer unpaid memo; its payment date counts instead of this one's. */
  latest_due_memo: { id: number; memo_no: number } | null;
  /** Older unpaid memos of this customer, oldest first. */
  previous_memos: PreviousMemo[];
  previous_due: string;
  /** total + previous_due */
  payable: string;
  /** Money taken towards `payable`. */
  received: string;
  /** Still to collect: this memo's due plus the older ones'. */
  balance: string;
  status: InvoiceStatus;
  order_status: OrderStatus;
  delivery_date: string | null;
  payment_due_date: string | null;
  assigned_to: string;
  channel: Channel | "";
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
  quantity: string | null;
  unit_price: string | null;
  /** Only with a null unit_price. */
  line_total?: string;
};

export type InvoiceCreateInput = {
  customer: { mobile: string; name: string; address: string };
  date?: string;
  delivery_date: string | null;
  payment_due_date: string | null;
  items: InvoiceItemInput[];
  discount: string;
  note: string;
  assigned_to: string;
  channel: Channel | "";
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
  assigned_to: string;
  channel: Channel | "";
};

export type InvoiceFilters = {
  page?: number;
  /** Search box: memo number, any part of the mobile, or customer name. */
  q?: string;
  mobile?: string;
  memo_no?: string;
  status?: InvoiceStatus | "";
  order_status?: OrderStatus | "";
  channel?: Channel | "";
  has_due?: boolean;
  date_from?: string;
  date_to?: string;
  section?: number;
  customer?: number;
};

/** A memo line as it was before or after a change. */
export type ItemSnapshot = {
  section: string;
  description: string;
  gsm: number | null;
  quantity: string | null;
  unit_price: string | null;
  line_total: string;
};

export type MemoFieldChange =
  | { field: "items"; old: ItemSnapshot[]; new: ItemSnapshot[] }
  | {
      field:
        | "date"
        | "delivery_date"
        | "payment_due_date"
        | "discount"
        | "total"
        | "note"
        | "order_status"
        | "status"
        | "cancel_reason"
        | "assigned_to"
        | "channel";
      old: string | null;
      new: string | null;
    };

/** One saved change of a memo. */
export type MemoChange = {
  id: number;
  changes: MemoFieldChange[];
  changed_at: string;
  changed_by: string;
};
