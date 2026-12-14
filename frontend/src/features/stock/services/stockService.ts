import { axios } from "@/lib/http";
import { cleanParams } from "@/lib/http/params";
import type { Paginated } from "@/types/api";

import type {
  MovementInput,
  StockItem,
  StockItemFilters,
  StockItemInput,
  StockMovement,
  StockMovementFilters,
} from "../types";

export function listItems(filters: StockItemFilters): Promise<Paginated<StockItem>> {
  // low/is_active=false must reach the API, so they aren't passed through cleanParams.
  const { low, is_active, ...rest } = filters;
  return axios.get("/stock-items/", {
    params: {
      ...cleanParams(rest),
      ...(low !== undefined && { low: String(low) }),
      ...(is_active !== undefined && { is_active: String(is_active) }),
    },
  });
}

export function getItem(id: number): Promise<StockItem> {
  return axios.get(`/stock-items/${id}/`);
}

export function createItem(input: StockItemInput): Promise<StockItem> {
  return axios.post("/stock-items/", input);
}

export function updateItem(id: number, input: Partial<StockItemInput>): Promise<StockItem> {
  return axios.patch(`/stock-items/${id}/`, input);
}

const MOVE_PATH: Record<MovementInput["type"], string> = {
  in: "stock-in",
  out: "stock-out",
  adjust: "adjust",
};

export function recordMovement(itemId: number, input: MovementInput): Promise<StockMovement> {
  const { type, ...body } = input;
  return axios.post(`/stock-items/${itemId}/${MOVE_PATH[type]}/`, body);
}

export function listMovements(filters: StockMovementFilters): Promise<Paginated<StockMovement>> {
  return axios.get("/stock-movements/", { params: cleanParams(filters) });
}
