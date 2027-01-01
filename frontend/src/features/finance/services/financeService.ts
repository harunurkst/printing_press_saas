import { axios } from "@/lib/http";
import { cleanParams } from "@/lib/http/params";
import type { Paginated } from "@/types/api";

import type {
  Category,
  Collection,
  DailyRow,
  Entry,
  EntryFilters,
  EntryInput,
  EntryKind,
  ReportRowsQuery,
  ReportSummary,
  SalesMemo,
} from "../types";

const ENDPOINT: Record<EntryKind, string> = { expense: "expenses", income: "incomes" };

export function listEntries(kind: EntryKind, filters: EntryFilters): Promise<Paginated<Entry>> {
  // is_void=false means "hide voided"; omitted means "show all".
  const { is_void, ...rest } = filters;
  return axios.get(`/${ENDPOINT[kind]}/`, {
    params: { ...cleanParams(rest), ...(is_void === false && { is_void: "false" }) },
  });
}

export function recordEntry(kind: EntryKind, input: EntryInput): Promise<Entry> {
  return axios.post(`/${ENDPOINT[kind]}/`, input);
}

export function voidEntry(kind: EntryKind, id: number, reason: string): Promise<Entry> {
  return axios.post(`/${ENDPOINT[kind]}/${id}/void/`, { reason });
}

export async function listCategories(kind: EntryKind): Promise<Category[]> {
  const page = await axios.get<Paginated<Category>, Paginated<Category>>("/finance-categories/", {
    params: { kind },
  });
  return page.results;
}

export function createCategory(input: { kind: EntryKind; name: string }): Promise<Category> {
  return axios.post("/finance-categories/", input);
}

export function updateCategory(
  id: number,
  input: Partial<Pick<Category, "name" | "is_active">>,
): Promise<Category> {
  return axios.patch(`/finance-categories/${id}/`, input);
}

export function getSummary(range: { date_from: string; date_to: string }): Promise<ReportSummary> {
  return axios.get("/reports/summary/", { params: range });
}

export function getDaily(range: { date_from: string; date_to: string }): Promise<DailyRow[]> {
  return axios.get("/reports/daily/", { params: range });
}

// The rows behind a report figure, for the same range (finance/views.py ReportViewSet).

export function listSalesMemos(query: ReportRowsQuery): Promise<Paginated<SalesMemo>> {
  return axios.get("/reports/sales/", { params: query });
}

export function listCollections(query: ReportRowsQuery): Promise<Paginated<Collection>> {
  return axios.get("/reports/collections/", { params: query });
}

export function listReportEntries(
  kind: EntryKind,
  query: ReportRowsQuery,
): Promise<Paginated<Entry>> {
  return axios.get(kind === "income" ? "/reports/other-income/" : "/reports/expenses/", {
    params: cleanParams(query),
  });
}
