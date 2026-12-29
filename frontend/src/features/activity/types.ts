import type { EntryKind, MemoRef } from "@/features/finance/types";
import type { MemoFieldChange, PaymentMethod } from "@/features/invoicing/types";
import type { MovementType, Unit } from "@/features/stock/types";

/** The kinds of activity, in the order the filter lists them (backend core/activity.py). */
export const ACTIVITY_KINDS = [
  "memo_created",
  "memo_changed",
  "memo_cancelled",
  "payment",
  "refund",
  "expense",
  "income",
  "entry_voided",
  "stock",
] as const;
export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

/** GET /activity/ — one thing someone did. Fields that don't apply to a kind are empty. */
export type Activity = {
  id: string;
  kind: ActivityKind;
  at: string;
  user: string | null;
  memo: MemoRef | null;
  /** Payments: the newer memo the money was taken on, when it paid off this older one. */
  collected_on: MemoRef | null;
  customer_name: string;
  amount: string | null;
  method: PaymentMethod | "";
  /** Expense/income category, or stock item. */
  description: string;
  /** Payment or entry note, void reason, stock note. */
  note: string;
  changes: MemoFieldChange[] | null;
  entry_kind: EntryKind | null;
  stock_type: MovementType | null;
  quantity: string | null;
  unit: Unit | "";
};

export type ActivityFilters = {
  page: number;
  date_from: string;
  date_to: string;
  user?: number;
  kind?: ActivityKind;
  memo_no?: number;
};

export type ActivityUser = { id: number; username: string };
