import { axios } from "@/lib/http";
import type { Paginated } from "@/types/api";

import type { Role, RoleInput, StaffUser, StaffUserInput } from "../types";

const BASE = "/users/";

export function listUsers(page: number): Promise<Paginated<StaffUser>> {
  return axios.get(BASE, { params: { page } });
}

export function createUser(input: StaffUserInput): Promise<StaffUser> {
  return axios.post(BASE, input);
}

export function updateUser(id: number, input: Partial<StaffUserInput>): Promise<StaffUser> {
  return axios.patch(`${BASE}${id}/`, input);
}

export async function listRoles(): Promise<Role[]> {
  // A press has a handful of roles; one page (50) is always enough.
  const page = await axios.get<Paginated<Role>, Paginated<Role>>("/roles/");
  return page.results;
}

export function createRole(input: RoleInput): Promise<Role> {
  return axios.post("/roles/", input);
}

export function updateRole(id: number, input: Partial<RoleInput>): Promise<Role> {
  return axios.patch(`/roles/${id}/`, input);
}

export function deleteRole(id: number): Promise<void> {
  return axios.delete(`/roles/${id}/`);
}
