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

export type CategoryAmount = { category: string; amount: string };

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
