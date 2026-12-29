// The permission catalog. These strings are exactly the backend's (core/permissions.py).
// Which permissions a user holds comes from the server (GET /api/v1/auth/me/), so the role ->
// permission map lives only in the backend. UI code checks permissions, never roles.
export const PERMISSIONS = {
  USERS_MANAGE: "users.manage",
  SETTINGS_MANAGE: "settings.manage",

  CUSTOMER_VIEW: "customer.view",
  CUSTOMER_EDIT: "customer.edit",

  INVOICE_VIEW: "invoice.view",
  INVOICE_CREATE: "invoice.create",
  INVOICE_EDIT: "invoice.edit",
  INVOICE_PAY: "invoice.pay",
  INVOICE_CANCEL: "invoice.cancel",
  INVOICE_STATUS: "invoice.status",
  INVOICE_REMINDERS: "invoice.reminders",
  INVOICE_HISTORY: "invoice.history",

  FINANCE_VIEW: "finance.view",
  FINANCE_CREATE: "finance.create",
  FINANCE_VOID: "finance.void",
  REPORTS_VIEW: "reports.view",

  STOCK_VIEW: "stock.view",
  STOCK_EDIT: "stock.edit",

  DATA_EXPORT: "data.export",
  ACTIVITY_VIEW: "activity.view",
} as const;

export type Permission = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

const KNOWN = new Set<string>(Object.values(PERMISSIONS));

export function isPermission(value: string): value is Permission {
  return KNOWN.has(value);
}
