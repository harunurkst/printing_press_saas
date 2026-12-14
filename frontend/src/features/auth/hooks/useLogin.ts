"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useRouter } from "@/i18n/navigation";

import { login } from "../services/authService";

import { SESSION_QUERY_KEY } from "./useSessionQuery";

/** Only same-app paths are allowed as a post-login destination (no open redirects). */
export function safeNextPath(next: string | null): string {
  return next?.startsWith("/dashboard") ? next : "/dashboard";
}

export function useLogin(next: string | null) {
  const router = useRouter();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: login,
    onSuccess: (user) => {
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
      router.replace(safeNextPath(next));
    },
  });
}
