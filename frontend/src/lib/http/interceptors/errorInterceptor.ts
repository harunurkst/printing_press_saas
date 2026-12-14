import { AxiosError } from "axios";

import type { AppError, AppErrorCode } from "@/types/api";

export const FORM_ERROR_KEY = "_form";

function getErrorCode(status: number): AppErrorCode {
  if (status === 400 || status === 422) return "VALIDATION_ERROR";
  if (status === 401) return "UNAUTHORIZED";
  if (status === 403) return "FORBIDDEN";
  if (status === 404) return "NOT_FOUND";
  if (status === 409) return "CONFLICT";
  if (status === 429) return "RATE_LIMITED";
  if (status >= 500) return "SERVER_ERROR";
  return "UNKNOWN_ERROR";
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

/**
 * DRF error bodies -> flat { "dotted.path": [messages] }.
 * Handles nested serializers ({customer: {mobile: [..]}}), list serializers
 * ({items: [{}, {quantity: [..]}]}), service errors ({"customer.name": [..]}) and
 * {detail: ".."} / {non_field_errors: [..]} which map to FORM_ERROR_KEY.
 */
export function flattenDrfErrors(data: unknown, prefix = ""): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  if (typeof data !== "object" || data === null) return out;

  for (const [rawKey, value] of Object.entries(data)) {
    const isGeneral = rawKey === "detail" || rawKey === "non_field_errors";
    const key = isGeneral && !prefix ? FORM_ERROR_KEY : prefix + rawKey;

    if (typeof value === "string") {
      out[key] = [value];
    } else if (isStringArray(value)) {
      out[key] = value;
    } else if (Array.isArray(value)) {
      value.forEach((entry, index) => {
        Object.assign(out, flattenDrfErrors(entry, `${key}.${index}.`));
      });
    } else if (typeof value === "object" && value !== null) {
      Object.assign(out, flattenDrfErrors(value, `${key}.`));
    }
  }
  return out;
}

/**
 * Axios/unknown errors -> AppError. `message` is the server's own text; it is empty when the
 * browser detected the problem itself (offline, timeout) or the server sent no message, and
 * the UI picks a translated text by `code` (hooks/useErrorText.ts).
 */
export function normalizeError(error: unknown): AppError {
  if (error instanceof AxiosError) {
    const { response, code } = error;

    if (code === "ECONNABORTED" || code === "ERR_CANCELED") {
      return { message: "", code: "TIMEOUT", statusCode: 0 };
    }
    if (!response) {
      return {
        message: "",
        code: "NETWORK_ERROR",
        statusCode: 0,
      };
    }

    const statusCode = response.status;
    const details = flattenDrfErrors(response.data);
    const firstMessage = Object.values(details).at(0)?.at(0);
    return {
      message:
        (FORM_ERROR_KEY in details ? details[FORM_ERROR_KEY].at(0) : undefined) ??
        firstMessage ??
        "",
      code: getErrorCode(statusCode),
      statusCode,
      ...(Object.keys(details).length > 0 && { details }),
    };
  }

  // A JavaScript error's own text is for developers, not counter staff.
  return { message: "", code: "UNKNOWN_ERROR", statusCode: 0 };
}
