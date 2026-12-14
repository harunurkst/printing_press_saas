"use client";

import { useQueryClient } from "@tanstack/react-query";

import { useRouter } from "@/i18n/navigation";

import { logout } from "../services/authService";

export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return async () => {
    try {
      await logout();
    } finally {
      // Drop every cached response so the next user never sees this user's data.
      queryClient.clear();
      router.replace("/login");
    }
  };
}
