"use client";

import type { ReactNode } from "react";

import type { Requirement } from "@/lib/rbac/policy";

import { useCan } from "../hooks/useCan";

type CanProps = Requirement & {
  children: ReactNode;
  /** Rendered instead of `children` when access is denied. Defaults to nothing. */
  fallback?: ReactNode;
};

/**
 * Show part of the UI only when the user has the permission(s).
 *
 *   <Can permission={PERMISSIONS.REPORTS_READ}>...</Can>
 *   <Can anyOf={[PERMISSIONS.ORDERS_WRITE, PERMISSIONS.QUOTES_WRITE]}>...</Can>
 */
export default function Can({ children, fallback = null, ...requirement }: CanProps) {
  const { satisfies } = useCan();
  return <>{satisfies(requirement as Requirement) ? children : fallback}</>;
}
