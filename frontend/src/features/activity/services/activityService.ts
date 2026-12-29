import { axios } from "@/lib/http";
import { cleanParams } from "@/lib/http/params";
import type { Paginated } from "@/types/api";

import type { Activity, ActivityFilters, ActivityUser } from "../types";

export function listActivity(filters: ActivityFilters): Promise<Paginated<Activity>> {
  return axios.get("/activity/", { params: cleanParams(filters) });
}

export async function listActivityUsers(): Promise<ActivityUser[]> {
  const page = await axios.get<Paginated<ActivityUser>, Paginated<ActivityUser>>(
    "/activity/users/",
  );
  return page.results;
}
