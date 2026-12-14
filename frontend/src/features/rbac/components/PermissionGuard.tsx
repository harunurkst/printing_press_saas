"use client";

import type { Requirement } from "@/lib/rbac/policy";

import { useCan } from "../hooks/useCan";

import AccessDenied from "./AccessDenied";

type PermissionGuardProps = Requirement & { children: React.ReactNode };

/**
 * Page-level gate. Rendered inside the dashboard, where <AuthGate> already guarantees a
 * signed-in user; users without the permission see an access-denied message instead.
 *
 *   <PermissionGuard permission={PERMISSIONS.INVOICE_VIEW}>...page...</PermissionGuard>
 */
export default function PermissionGuard({ children, ...requirement }: PermissionGuardProps) {
  const { satisfies } = useCan();
  return satisfies(requirement as Requirement) ? children : <AccessDenied />;
}
