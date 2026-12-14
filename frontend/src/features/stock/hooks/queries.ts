"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as api from "../services/stockService";
import type {
  MovementInput,
  StockItemFilters,
  StockItemInput,
  StockMovementFilters,
} from "../types";

export const stockKeys = {
  all: ["stock"] as const,
  items: () => [...stockKeys.all, "items"] as const,
  itemList: (filters: StockItemFilters) => [...stockKeys.items(), "list", filters] as const,
  item: (id: number) => [...stockKeys.items(), "detail", id] as const,
  movements: (filters: StockMovementFilters) => [...stockKeys.all, "movements", filters] as const,
};

export function useStockItems(filters: StockItemFilters) {
  return useQuery({
    queryKey: stockKeys.itemList(filters),
    queryFn: () => api.listItems(filters),
    placeholderData: keepPreviousData,
  });
}

export function useStockItem(id: number | null) {
  return useQuery({
    queryKey: stockKeys.item(id ?? 0),
    queryFn: () => api.getItem(id ?? 0),
    enabled: id !== null,
  });
}

export function useStockMovements(filters: StockMovementFilters) {
  return useQuery({
    queryKey: stockKeys.movements(filters),
    queryFn: () => api.listMovements(filters),
    placeholderData: keepPreviousData,
  });
}

function useInvalidateStock() {
  const queryClient = useQueryClient();
  return () => void queryClient.invalidateQueries({ queryKey: stockKeys.all });
}

export function useSaveItem() {
  const onSuccess = useInvalidateStock();
  return useMutation({
    // The server ignores `unit` on update: it is fixed once the item exists.
    mutationFn: ({ id, input }: { id?: number; input: StockItemInput }) =>
      id === undefined ? api.createItem(input) : api.updateItem(id, input),
    onSuccess,
  });
}

export function useRecordMovement() {
  const onSuccess = useInvalidateStock();
  return useMutation({
    mutationFn: ({ itemId, input }: { itemId: number; input: MovementInput }) =>
      api.recordMovement(itemId, input),
    onSuccess,
  });
}
