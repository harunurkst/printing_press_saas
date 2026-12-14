import type { DefaultOptions } from "@tanstack/react-query";
import { QueryClient } from "@tanstack/react-query";

import { isAppError } from "@/types/api";

// ────────────────────────────────────────────────────────────
// Default config
// ────────────────────────────────────────────────────────────
const queryConfig: DefaultOptions = {
  queries: {
    staleTime: 1000 * 60 * 2, // 2 min — data stays fresh, avoids unnecessary refetches
    gcTime: 1000 * 60 * 10, // 10 min — keep unused cache in memory
    // Retry a failed load once, but not a 4xx: "not found" or "not allowed" won't change on retry.
    retry: (failures, error) =>
      failures < 1 && !(isAppError(error) && error.statusCode >= 400 && error.statusCode < 500),
    refetchOnWindowFocus: false, // don't refetch just because user switched tabs
    refetchOnReconnect: true, // do refetch when internet comes back
  },
  mutations: {
    retry: false, // never retry mutations — side effects are not safe to retry
  },
};

// ────────────────────────────────────────────────────────────
// Singleton QueryClient — safe for frontend-only Next.js apps
// ────────────────────────────────────────────────────────────
export const queryClient = new QueryClient({
  defaultOptions: queryConfig,
});
