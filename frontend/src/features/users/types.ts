import type { Permission } from "@/lib/rbac/permissions";
import type { RoleRef } from "@/lib/rbac/roles";

export type StaffUser = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  /** Role id. */
  role: number;
  is_active: boolean;
};

export type StaffUserInput = Omit<StaffUser, "id"> & { password?: string };

export type Role = RoleRef & {
  permissions: Permission[];
  is_owner: boolean;
  user_count: number;
};

export type RoleInput = { name: string; permissions: Permission[] };
