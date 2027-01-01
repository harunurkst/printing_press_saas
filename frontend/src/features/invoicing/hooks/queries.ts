"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { cleanParams } from "@/lib/http/params";

import * as api from "../services/invoicingService";
import type { DeliveryFilters, InvoiceDetail, InvoiceFilters } from "../types";

// One key factory per feature so invalidation is precise and greppable.
export const invoicingKeys = {
  all: ["invoicing"] as const,
  invoices: () => [...invoicingKeys.all, "invoices"] as const,
  invoiceLists: () => [...invoicingKeys.invoices(), "list"] as const,
  // Keyed by the params actually sent, so screens asking for the same page share one cache entry.
  invoiceList: (filters: InvoiceFilters) =>
    [...invoicingKeys.invoiceLists(), cleanParams(filters)] as const,
  invoice: (id: number) => [...invoicingKeys.invoices(), "detail", id] as const,
  // Under invoices(), so any payment, new memo or date change refreshes them.
  reminders: (noDate: boolean, page: number) =>
    [...invoicingKeys.invoices(), "reminders", noDate, page] as const,
  // Under invoices(), so a status change or new delivery date refreshes them.
  deliveries: (filters: DeliveryFilters) =>
    [...invoicingKeys.invoices(), "deliveries", cleanParams(filters)] as const,
  // Under invoices(), so every saved change refreshes it.
  history: (id: number, page: number) =>
    [...invoicingKeys.invoices(), "history", id, page] as const,
  // Under invoices(), so a memo changed in another tab is not downloaded stale.
  copies: (from: string, to: string) => [...invoicingKeys.invoices(), "copies", from, to] as const,
  customers: () => [...invoicingKeys.all, "customers"] as const,
  customerList: (params: object) => [...invoicingKeys.customers(), "list", params] as const,
  customer: (id: number) => [...invoicingKeys.customers(), "detail", id] as const,
  customerByMobile: (mobile: string) => [...invoicingKeys.customers(), "mobile", mobile] as const,
  sections: () => [...invoicingKeys.all, "sections"] as const,
};

export function useInvoices(filters: InvoiceFilters, enabled = true) {
  return useQuery({
    queryKey: invoicingKeys.invoiceList(filters),
    queryFn: () => api.listInvoices(filters),
    placeholderData: keepPreviousData,
    enabled,
  });
}

export function useReminders(noDate: boolean, page = 1) {
  return useQuery({
    queryKey: invoicingKeys.reminders(noDate, page),
    queryFn: () => api.listReminders(noDate, page),
    placeholderData: keepPreviousData,
    refetchInterval: 10 * 60_000, // a screen left open overnight still shows today's reminders
  });
}

export function useDeliveries(filters: DeliveryFilters) {
  return useQuery({
    queryKey: invoicingKeys.deliveries(filters),
    queryFn: () => api.listDeliveries(filters),
    placeholderData: keepPreviousData,
    refetchInterval: 10 * 60_000, // a screen left open overnight still shows today's deliveries
  });
}

export function useInvoice(id: number | null) {
  return useQuery({
    queryKey: invoicingKeys.invoice(id ?? 0),
    queryFn: () => api.getInvoice(id ?? 0),
    enabled: id !== null,
  });
}

export function useMemoCopies(from: string, to: string, enabled: boolean) {
  return useQuery({
    queryKey: invoicingKeys.copies(from, to),
    queryFn: () => api.listMemoCopies(from, to),
    enabled,
  });
}

export function useInvoiceHistory(id: number, page: number) {
  return useQuery({
    queryKey: invoicingKeys.history(id, page),
    queryFn: () => api.listInvoiceHistory(id, page),
    placeholderData: keepPreviousData,
  });
}

export function useSections() {
  return useQuery({ queryKey: invoicingKeys.sections(), queryFn: api.listSections });
}

export function useCustomerByMobile(mobile: string | null) {
  return useQuery({
    queryKey: invoicingKeys.customerByMobile(mobile ?? ""),
    queryFn: () => api.findCustomerByMobile(mobile ?? ""),
    enabled: mobile !== null,
    staleTime: 30_000,
  });
}

export function useCustomers(params: { page?: number; search?: string }) {
  return useQuery({
    queryKey: invoicingKeys.customerList(params),
    queryFn: () => api.listCustomers(params),
    placeholderData: keepPreviousData,
  });
}

export function useCustomer(id: number | null) {
  return useQuery({
    queryKey: invoicingKeys.customer(id ?? 0),
    queryFn: () => api.getCustomer(id ?? 0),
    enabled: id !== null,
  });
}

/**
 * After any invoice write: store the returned invoice as its detail (no refetch needed), and
 * refresh lists, dashboards and customer dues.
 */
function useInvoiceWriteSuccess() {
  const queryClient = useQueryClient();
  return (invoice: InvoiceDetail) => {
    // All memos, not just this one: a payment can clear older memos of the same customer.
    void queryClient.invalidateQueries({ queryKey: invoicingKeys.invoices() });
    queryClient.setQueryData(invoicingKeys.invoice(invoice.id), invoice);
    void queryClient.invalidateQueries({ queryKey: invoicingKeys.customers() });
    void queryClient.invalidateQueries({ queryKey: ["finance", "reports"] });
  };
}

export function useCreateInvoice() {
  const onSuccess = useInvoiceWriteSuccess();
  return useMutation({ mutationFn: api.createInvoice, onSuccess });
}

export function useUpdateInvoice(id: number) {
  const onSuccess = useInvoiceWriteSuccess();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.updateInvoice>[1]) => api.updateInvoice(id, input),
    onSuccess,
  });
}

export function useAddPayment(id: number) {
  const onSuccess = useInvoiceWriteSuccess();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.addPayment>[1]) => api.addPayment(id, input),
    onSuccess,
  });
}

export function useSetPaymentDueDate(id: number) {
  const onSuccess = useInvoiceWriteSuccess();
  return useMutation({
    mutationFn: (date: string | null) => api.setPaymentDueDate(id, date),
    onSuccess,
  });
}

export function useSetOrderStatus(id: number) {
  const onSuccess = useInvoiceWriteSuccess();
  return useMutation({
    mutationFn: (status: Parameters<typeof api.setOrderStatus>[1]) =>
      api.setOrderStatus(id, status),
    onSuccess,
  });
}

export function useCancelInvoice(id: number) {
  const onSuccess = useInvoiceWriteSuccess();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.cancelInvoice>[1]) => api.cancelInvoice(id, input),
    onSuccess,
  });
}

export function useUpdateCustomer(id: number) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: Parameters<typeof api.updateCustomer>[1]) => api.updateCustomer(id, input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: invoicingKeys.customers() }),
  });
}

export function useSaveSection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id?: number; name?: string; is_active?: boolean }) => {
      const { id, ...data } = input;
      return id === undefined
        ? api.createSection({ name: data.name ?? "" })
        : api.updateSection(id, data);
    },
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: invoicingKeys.sections() }),
  });
}
