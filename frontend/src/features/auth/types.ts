import type { Permission } from "@/lib/rbac/permissions";
import type { RoleRef } from "@/lib/rbac/roles";

export type Organization = {
  id: number;
  name: string;
  address: string;
  phone: string;
  tagline: string;
  proprietor: string;
  email: string;
  facebook: string;
};

/** GET /api/v1/auth/me/ as the API sends it. */
export type MeResponse = {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  role: RoleRef;
  organization: Organization;
  permissions: string[];
};

/** The signed-in user as the UI uses it. */
export type SessionUser = {
  id: number;
  username: string;
  displayName: string;
  role: RoleRef;
  organization: Organization;
  permissions: ReadonlySet<Permission>;
};

export type LoginPayload = {
  username: string;
  password: string;
};
