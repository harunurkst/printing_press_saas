"use client";

import { createContext, useContext } from "react";

import type { SessionUser } from "../types";

export const SessionContext = createContext<SessionUser | null>(null);

/** The signed-in user. Only usable below <AuthGate>, which guarantees a session. */
export function useSession(): SessionUser {
  const user = useContext(SessionContext);
  if (!user) {
    throw new Error("useSession must be used inside <AuthGate>");
  }
  return user;
}
