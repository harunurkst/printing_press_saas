import type { Role } from "@/lib/rbac/roles";

export type StaffUser = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: Role;
  is_active: boolean;
};

export type StaffUserInput = Omit<StaffUser, "id"> & { password?: string };
