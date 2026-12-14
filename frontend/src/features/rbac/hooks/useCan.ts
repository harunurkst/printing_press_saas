"use client";

import { useMemo } from "react";

import { useSession } from "@/features/auth/components/SessionContext";
import type { Permission } from "@/lib/rbac/permissions";
import { satisfies, type Requirement } from "@/lib/rbac/policy";

/** Permission checks for the current user, for client components and handlers. */
export function useCan() {
  const { permissions } = useSession();

  return useMemo(
    () => ({
      permissions,
      can: (permission: Permission) => permissions.has(permission),
      satisfies: (requirement: Requirement) => satisfies(permissions, requirement),
    }),
    [permissions],
  );
}
