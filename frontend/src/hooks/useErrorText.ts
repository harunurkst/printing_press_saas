import { useTranslations } from "next-intl";
import { useCallback } from "react";

import { isAppError } from "@/types/api";

/**
 * Text to show for a failed request. The server's own message when it sent one; otherwise
 * (no connection, timeout, a crash) a message in the UI language, chosen by error code.
 */
export function useErrorText(): (error: unknown) => string {
  const t = useTranslations("common.errors");
  return useCallback(
    (error: unknown) => {
      if (isAppError(error)) {
        if (error.message) return error.message;
        if (error.code === "NETWORK_ERROR") return t("network");
        if (error.code === "TIMEOUT") return t("timeout");
      }
      return t("unknown");
    },
    [t],
  );
}
