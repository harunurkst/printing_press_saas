export const UNITS = ["sheet", "ream", "kg", "litre", "piece"] as const;
export type Unit = (typeof UNITS)[number];

export const MOVEMENT_TYPES = ["in", "out", "adjust"] as const;
export type MovementType = (typeof MOVEMENT_TYPES)[number];

/** Quantities are decimal strings with 3 places ("12.500"); on_hand is summed by the server. */
export type StockItem = {
  id: number;
  name: string;
  unit: Unit;
  reorder_level: string;
  is_active: boolean;
  on_hand: string;
  is_low: boolean;
};

export type StockItemInput = {
  name: string;
  unit: Unit;
  reorder_level: string;
  is_active: boolean;
};

export type StockItemFilters = {
  page?: number;
  search?: string;
  low?: boolean;
  is_active?: boolean;
};

/** quantity is signed: in > 0, out < 0, adjust either way. */
export type StockMovement = {
  id: number;
  date: string;
  item: { id: number; name: string; unit: Unit };
  type: MovementType;
  quantity: string;
  unit_cost: string | null;
  note: string;
  created_by: string;
  created_at: string;
};

export type StockMovementFilters = {
  page?: number;
  item?: number;
  type?: MovementType;
  date_from?: string;
  date_to?: string;
};

export type StockInInput = {
  quantity: string;
  unit_cost: string | null;
  date: string;
  note: string;
};
export type StockOutInput = { quantity: string; date: string; note: string };
export type AdjustInput = { counted: string; date: string; note: string };

export type MovementInput =
  | ({ type: "in" } & StockInInput)
  | ({ type: "out" } & StockOutInput)
  | ({ type: "adjust" } & AdjustInput);
