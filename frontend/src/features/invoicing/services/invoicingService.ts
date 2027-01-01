import { axios } from "@/lib/http";
import { cleanParams } from "@/lib/http/params";
import type { Paginated } from "@/types/api";

import type {
  Customer,
  CustomerDetail,
  DeliveryFilters,
  DeliveryReminder,
  InvoiceCreateInput,
  InvoiceDetail,
  InvoiceFilters,
  InvoiceListItem,
  InvoiceUpdateInput,
  MemoChange,
  OrderStatus,
  PaymentMethod,
  PaymentReminder,
  Section,
} from "../types";

// --- invoices ---------------------------------------------------------------------------------

export function listInvoices(filters: InvoiceFilters): Promise<Paginated<InvoiceListItem>> {
  return axios.get("/invoices/", { params: cleanParams(filters) });
}

export function listReminders(noDate: boolean, page: number): Promise<Paginated<PaymentReminder>> {
  return axios.get("/invoices/reminders/", { params: { no_date: noDate, page } });
}

export function listDeliveries(filters: DeliveryFilters): Promise<Paginated<DeliveryReminder>> {
  return axios.get("/invoices/deliveries/", { params: cleanParams(filters) });
}

export function getInvoice(id: number): Promise<InvoiceDetail> {
  return axios.get(`/invoices/${id}/`);
}

/** Every memo dated in the range, in full and oldest first. The server sends 50 at a time. */
export async function listMemoCopies(from: string, to: string): Promise<InvoiceDetail[]> {
  const memos: InvoiceDetail[] = [];
  for (let page = 1; ; page += 1) {
    const data = await axios.get<Paginated<InvoiceDetail>, Paginated<InvoiceDetail>>(
      "/invoices/copies/",
      { params: { date_from: from, date_to: to, page } },
    );
    memos.push(...data.results);
    if (!data.next) return memos;
  }
}

export function listInvoiceHistory(id: number, page: number): Promise<Paginated<MemoChange>> {
  return axios.get(`/invoices/${id}/history/`, { params: { page } });
}

export function createInvoice(input: InvoiceCreateInput): Promise<InvoiceDetail> {
  return axios.post("/invoices/", input);
}

export function updateInvoice(id: number, input: InvoiceUpdateInput): Promise<InvoiceDetail> {
  return axios.put(`/invoices/${id}/`, input);
}

export function addPayment(
  id: number,
  input: { amount: string; method: PaymentMethod; note: string; next_due_date: string | null },
): Promise<InvoiceDetail> {
  return axios.post(`/invoices/${id}/payments/`, input);
}

export function setPaymentDueDate(id: number, date: string | null): Promise<InvoiceDetail> {
  return axios.post(`/invoices/${id}/payment-due-date/`, { payment_due_date: date });
}

export function setOrderStatus(id: number, orderStatus: OrderStatus): Promise<InvoiceDetail> {
  return axios.post(`/invoices/${id}/order-status/`, { order_status: orderStatus });
}

export function cancelInvoice(
  id: number,
  input: { reason: string; refund_method: PaymentMethod },
): Promise<InvoiceDetail> {
  return axios.post(`/invoices/${id}/cancel/`, input);
}

// --- customers --------------------------------------------------------------------------------

/** Exact lookup by mobile (the API normalizes +880/dashes). Null when not found. */
export async function findCustomerByMobile(mobile: string): Promise<Customer | null> {
  const page = await axios.get<Paginated<Customer>, Paginated<Customer>>("/customers/", {
    params: { mobile },
  });
  return page.results[0] ?? null;
}

export function listCustomers(params: {
  page?: number;
  search?: string;
}): Promise<Paginated<Customer>> {
  return axios.get("/customers/", { params: cleanParams(params) });
}

export function getCustomer(id: number): Promise<CustomerDetail> {
  return axios.get(`/customers/${id}/`);
}

export function updateCustomer(
  id: number,
  input: Pick<Customer, "mobile" | "name" | "address">,
): Promise<Customer> {
  return axios.patch(`/customers/${id}/`, input);
}

// --- sections ---------------------------------------------------------------------------------

export async function listSections(): Promise<Section[]> {
  // A press has a handful of sections; one page (50) is always enough.
  const page = await axios.get<Paginated<Section>, Paginated<Section>>("/sections/");
  return page.results;
}

export function createSection(input: { name: string }): Promise<Section> {
  return axios.post("/sections/", input);
}

export function updateSection(id: number, input: Partial<Omit<Section, "id">>): Promise<Section> {
  return axios.patch(`/sections/${id}/`, input);
}
