import { axios } from "@/lib/http";
import { isPermission } from "@/lib/rbac/permissions";

import type { LoginPayload, MeResponse, SessionUser } from "../types";

function toSessionUser(me: MeResponse): SessionUser {
  const fullName = `${me.first_name} ${me.last_name}`.trim();
  return {
    id: me.id,
    username: me.username,
    displayName: fullName || me.username,
    role: me.role,
    organization: me.organization,
    permissions: new Set(me.permissions.filter(isPermission)),
  };
}

/** Sets the csrftoken cookie; must run before the first POST (login). */
function ensureCsrfCookie(): Promise<void> {
  return axios.get("/auth/csrf/");
}

export async function fetchMe(): Promise<SessionUser> {
  return toSessionUser(await axios.get<MeResponse, MeResponse>("/auth/me/"));
}

export async function login(payload: LoginPayload): Promise<SessionUser> {
  await ensureCsrfCookie();
  return toSessionUser(await axios.post<MeResponse, MeResponse>("/auth/login/", payload));
}

export function logout(): Promise<void> {
  return axios.post("/auth/logout/");
}
