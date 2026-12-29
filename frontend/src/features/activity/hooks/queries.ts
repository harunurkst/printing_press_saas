"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { cleanParams } from "@/lib/http/params";

import * as api from "../services/activityService";
import type { ActivityFilters } from "../types";

export const activityKeys = {
  all: ["activity"] as const,
  list: (filters: ActivityFilters) => [...activityKeys.all, "list", cleanParams(filters)] as const,
  users: () => [...activityKeys.all, "users"] as const,
};

export function useActivity(filters: ActivityFilters, enabled = true) {
  return useQuery({
    queryKey: activityKeys.list(filters),
    queryFn: () => api.listActivity(filters),
    placeholderData: keepPreviousData,
    // Every action of every user lands here, most of them on other screens or computers, so
    // no mutation can keep it fresh: always reload when the log is opened.
    staleTime: 0,
    enabled,
  });
}

export function useActivityUsers() {
  return useQuery({ queryKey: activityKeys.users(), queryFn: api.listActivityUsers });
}
