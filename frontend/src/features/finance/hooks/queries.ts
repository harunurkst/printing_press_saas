"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as api from "../services/financeService";
import type { EntryFilters, EntryInput, EntryKind, ReportRowsQuery } from "../types";

export const financeKeys = {
  all: ["finance"] as const,
  entries: (kind: EntryKind) => [...financeKeys.all, "entries", kind] as const,
  entryList: (kind: EntryKind, filters: EntryFilters) =>
    [...financeKeys.entries(kind), filters] as const,
  categories: (kind: EntryKind) => [...financeKeys.all, "categories", kind] as const,
  reports: () => [...financeKeys.all, "reports"] as const,
  summary: (from: string, to: string) => [...financeKeys.reports(), "summary", from, to] as const,
  daily: (from: string, to: string) => [...financeKeys.reports(), "daily", from, to] as const,
  rows: (figure: string, query: ReportRowsQuery) =>
    [...financeKeys.reports(), "rows", figure, query] as const,
};

export function useEntries(kind: EntryKind, filters: EntryFilters) {
  return useQuery({
    queryKey: financeKeys.entryList(kind, filters),
    queryFn: () => api.listEntries(kind, filters),
    placeholderData: keepPreviousData,
  });
}

export function useCategories(kind: EntryKind) {
  return useQuery({
    queryKey: financeKeys.categories(kind),
    queryFn: () => api.listCategories(kind),
  });
}

export function useSummary(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: financeKeys.summary(from, to),
    queryFn: () => api.getSummary({ date_from: from, date_to: to }),
    enabled,
  });
}

export function useDaily(from: string, to: string, enabled = true) {
  return useQuery({
    queryKey: financeKeys.daily(from, to),
    queryFn: () => api.getDaily({ date_from: from, date_to: to }),
    enabled,
  });
}

export function useSalesMemos(query: ReportRowsQuery, enabled = true) {
  return useQuery({
    queryKey: financeKeys.rows("sales", query),
    queryFn: () => api.listSalesMemos(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useCollections(query: ReportRowsQuery, enabled = true) {
  return useQuery({
    queryKey: financeKeys.rows("collected", query),
    queryFn: () => api.listCollections(query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useReportEntries(kind: EntryKind, query: ReportRowsQuery, enabled = true) {
  return useQuery({
    queryKey: financeKeys.rows(kind, query),
    queryFn: () => api.listReportEntries(kind, query),
    placeholderData: keepPreviousData,
    enabled,
  });
}

function useInvalidateEntries(kind: EntryKind) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: financeKeys.entries(kind) });
    void queryClient.invalidateQueries({ queryKey: financeKeys.reports() });
  };
}

export function useRecordEntry(kind: EntryKind) {
  const onSuccess = useInvalidateEntries(kind);
  return useMutation({
    mutationFn: (input: EntryInput) => api.recordEntry(kind, input),
    onSuccess,
  });
}

export function useVoidEntry(kind: EntryKind) {
  const onSuccess = useInvalidateEntries(kind);
  return useMutation({
    mutationFn: ({ id, reason }: { id: number; reason: string }) => api.voidEntry(kind, id, reason),
    onSuccess,
  });
}

export function useSaveCategory(kind: EntryKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id?: number; name?: string; is_active?: boolean }) => {
      const { id, ...data } = input;
      return id === undefined
        ? api.createCategory({ kind, name: data.name ?? "" })
        : api.updateCategory(id, data);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: financeKeys.categories(kind) }),
  });
}
