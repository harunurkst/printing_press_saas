import type { AppError } from "./api";

// Every API call rejects with a normalized AppError (see lib/http), so type query/mutation
// errors accordingly instead of the default `Error`.
declare module "@tanstack/react-query" {
  interface Register {
    defaultError: AppError;
  }
}
