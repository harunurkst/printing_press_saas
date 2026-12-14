import { axios } from "@/lib/http";
import type { Paginated } from "@/types/api";

import type { StaffUser, StaffUserInput } from "../types";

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
