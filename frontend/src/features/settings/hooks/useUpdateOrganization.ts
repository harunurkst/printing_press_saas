"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { SESSION_QUERY_KEY } from "@/features/auth/hooks/useSessionQuery";
import type { SessionUser } from "@/features/auth/types";

import { updateOrganization } from "../services/organizationService";

/** Saves press details and updates the session in place, so memo headers change at once. */
export function useUpdateOrganization() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateOrganization,
    onSuccess: (organization) => {
      queryClient.setQueryData<SessionUser>(SESSION_QUERY_KEY, (user) =>
        user ? { ...user, organization } : user,
      );
    },
  });
}
