"use client";

import { useQuery } from "@tanstack/react-query";

import { fetchMe } from "../services/authService";

export const SESSION_QUERY_KEY = ["auth", "me"] as const;

export function useSessionQuery() {
  return useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: fetchMe,
    retry: false,
    staleTime: 5 * 60_000,
  });
}
