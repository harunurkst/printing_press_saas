import type { FieldValues, Path, UseFormSetError } from "react-hook-form";

import { FORM_ERROR_KEY } from "@/lib/http/interceptors/errorInterceptor";

/**
 * Maps API field names to form field names. `*` stands for a list index, e.g.
 * { "customer.mobile": "mobile", "items.*.unit_price": "items.*.unitPrice" }.
 * Keys not in the map are used as-is when they name a form field.
 */
export type ServerFieldMap = Record<string, string>;

function mapKey(apiKey: string, fieldMap: ServerFieldMap): string {
  if (fieldMap[apiKey]) return fieldMap[apiKey];
  const wildcard = apiKey.replace(/\.\d+\./g, ".*.");
  const mapped = fieldMap[wildcard];
  if (!mapped) return apiKey;
  const indexes = apiKey.match(/\.(\d+)\./g) ?? [];
  return indexes.reduce((key, index) => key.replace(".*.", index), mapped);
}

/**
 * Puts API validation errors (AppError.details) on the matching form fields, so the user sees
 * them next to the input, and returns the messages that belong to no field, for a form-level
 * alert. `fields` lists the form's top-level field names.
 */
export function applyServerErrors<T extends FieldValues>(
  details: Record<string, string[]>,
  setError: UseFormSetError<T> | undefined,
  fieldMap: ServerFieldMap,
  fields: readonly string[],
): string[] {
  const leftover: string[] = [];
  for (const [apiKey, messages] of Object.entries(details)) {
    const message = messages.join(" ");
    const key = apiKey === FORM_ERROR_KEY ? apiKey : mapKey(apiKey, fieldMap);
    const root = key.split(".")[0] ?? "";
    if (setError && key !== FORM_ERROR_KEY && fields.includes(root)) {
      setError(key as Path<T>, { type: "server", message });
    } else {
      leftover.push(message);
    }
  }
  return leftover;
}
