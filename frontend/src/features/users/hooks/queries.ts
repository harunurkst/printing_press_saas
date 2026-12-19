"use client";

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as api from "../services/usersService";
import type { RoleInput, StaffUserInput } from "../types";

const usersKeys = {
  all: ["users"] as const,
  list: (page: number) => [...usersKeys.all, page] as const,
  roles: ["users", "roles"] as const,
};

export function useUsers(page: number) {
  return useQuery({
    queryKey: usersKeys.list(page),
    queryFn: () => api.listUsers(page),
    placeholderData: keepPreviousData,
  });
}

export function useSaveUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: Partial<StaffUserInput> }) =>
      id === undefined ? api.createUser(input as StaffUserInput) : api.updateUser(id, input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: usersKeys.all }),
  });
}

export function useRoles() {
  return useQuery({ queryKey: usersKeys.roles, queryFn: api.listRoles });
}

export function useSaveRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, input }: { id?: number; input: RoleInput }) =>
      id === undefined ? api.createRole(input) : api.updateRole(id, input),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: usersKeys.all }),
  });
}

export function useDeleteRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: api.deleteRole,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: usersKeys.all }),
  });
}
