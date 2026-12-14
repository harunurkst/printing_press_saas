import type { Organization } from "@/features/auth/types";
import { axios } from "@/lib/http";

export type OrganizationInput = Pick<Organization, "name" | "address" | "phone">;

/** Updates the signed-in user's own press (no id: the server uses the session's press). */
export function updateOrganization(input: OrganizationInput): Promise<Organization> {
  return axios.patch("/organization/", input);
}
