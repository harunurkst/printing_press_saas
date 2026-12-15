"use client";

import { useCan } from "@/features/rbac/hooks/useCan";
import { toCents } from "@/lib/money";
import { PERMISSIONS } from "@/lib/rbac/permissions";

import { useCustomer, useCustomerByMobile } from "./queries";

/** The unpaid memos of the customer with this mobile (null until one is found). */
export function useOpenDues(mobile: string | null) {
  const { can } = useCan();
  const found = useCustomerByMobile(mobile).data ?? null;
  const detail = useCustomer(found && can(PERMISSIONS.CUSTOMER_VIEW) ? found.id : null);
  const memos = detail.data?.open_memos ?? [];
  return {
    memos,
    total: detail.data?.total_due ?? "0",
    cents: memos.reduce((sum, m) => sum + (toCents(m.due) ?? 0n), 0n),
  };
}
