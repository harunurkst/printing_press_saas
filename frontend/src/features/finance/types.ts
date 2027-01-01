import type { PaymentMethod } from "@/features/invoicing/types";

export type EntryKind = "expense" | "income";

export type Category = { id: number; kind: EntryKind; name: string; is_active: boolean };

export type Entry = {
  id: number;
  date: string;
  category: { id: number; name: string };
  amount: string;
  method: PaymentMethod;
  note: string;
  is_void: boolean;
  void_reason: string;
  voided_at: string | null;
  voided_by: string | null;
  created_by: string;
  created_at: string;
};

export type EntryInput = {
  category: number;
  amount: string;
  method: PaymentMethod;
  date: string;
  note: string;
};

export type EntryFilters = {
  page?: number;
  category?: number;
  date_from?: string;
  date_to?: string;
  is_void?: boolean;
};

export type CategoryAmount = { category_id: number; category: string; amount: string };

/** GET /reports/summary/ — definitions in docs/PLAN.md §6. */
export type ReportSummary = {
  date_from: string;
  date_to: string;
  sales: string;
  collected: string;
  collected_by_method: Partial<Record<PaymentMethod, string>>;
  other_income: string;
  other_income_by_category: CategoryAmount[];
  expenses: string;
  expenses_by_category: CategoryAmount[];
  profit: string;
  net_cash: string;
  outstanding_due: string;
};

export type DailyRow = {
  date: string;
  sales: string;
  collected: string;
  other_income: string;
  expenses: string;
};

/** The figures of the report that can be opened to see the rows behind them. */
export const REPORT_FIGURES = ["sales", "collected", "other_income", "expenses"] as const;
export type ReportFigure = (typeof REPORT_FIGURES)[number];

export type MemoRef = { id: number; memo_no: number };

/** GET /reports/sales/ — a memo counted in sales. */
export type SalesMemo = {
  id: number;
  memo_no: number;
  date: string;
  customer_name: string;
  customer_mobile: string;
  total: string;
  paid: string;
  due: string;
  created_by: string | null;
  created_at: string;
};

/** GET /reports/collections/ — a payment, or a refund (negative amount). */
export type Collection = {
  id: number;
  paid_at: string;
  kind: "payment" | "refund";
  amount: string;
  method: PaymentMethod;
  memo: MemoRef;
  /** The newer memo the money was taken on, when it paid off this older one. */
  collected_on: MemoRef | null;
  customer_name: string;
  customer_mobile: string;
  received_by: string | null;
  note: string;
};

export type ReportRowsQuery = {
  date_from: string;
  date_to: string;
  page: number;
  /** Expense and other-income rows only: one category's, as opened from its breakdown line. */
  category?: number;
};
