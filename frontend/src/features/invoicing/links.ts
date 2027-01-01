// Detail pages take `?id=` because a static export has no dynamic segments (AGENTS.md).
export const invoiceHref = (id: number) => `/dashboard/invoices/view/?id=${id}`;
export const invoicePrintHref = (id: number) => `/print/invoice/?id=${id}`;
export const memoCopiesHref = (from: string, to: string) =>
  `/print/invoices/?from=${from}&to=${to}`;
export const deliveriesHref = "/dashboard/deliveries/";
export const customerHref = (id: number) => `/dashboard/customers/view/?id=${id}`;
