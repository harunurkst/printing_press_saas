import { useTranslations } from "next-intl";

import type { RoleRef } from "@/lib/rbac/roles";

export function useRoleName() {
  const t = useTranslations("dashboard.roles");
  return (role: RoleRef) => (role.key ? t(role.key) : role.name);
}
