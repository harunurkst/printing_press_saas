"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";

import ErrorState from "@/components/feedback/ErrorState";
import FullPageLoader from "@/components/feedback/FullPageLoader";
import { usePathname, useRouter } from "@/i18n/navigation";
import { setUnauthorizedHandler } from "@/lib/http";

import { SESSION_QUERY_KEY, useSessionQuery } from "../hooks/useSessionQuery";

import { SessionContext } from "./SessionContext";

/**
 * Client-side session gate (the app is a static export, so there is no server to check).
 * Signed-out users go to /login?next=<page>. This only shapes the UI; the API enforces auth.
 */
export default function AuthGate({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: user, error, isPending, refetch } = useSessionQuery();
  const signedOut = error?.statusCode === 401;

  useEffect(() => {
    // Any 401 later (session expired) drops the cached session, which re-runs this gate.
    setUnauthorizedHandler(() => {
      void queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    });
    return () => setUnauthorizedHandler(null);
  }, [queryClient]);

  useEffect(() => {
    if (signedOut) {
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== SESSION_QUERY_KEY[0] });
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [signedOut, pathname, router, queryClient]);

  if (isPending || signedOut) return <FullPageLoader />;
  if (error) return <ErrorState error={error} onRetry={() => void refetch()} />;

  return <SessionContext.Provider value={user}>{children}</SessionContext.Provider>;
}
