import { useState } from "react";
import type { FieldValues, UseFormSetError } from "react-hook-form";

import { applyServerErrors, type ServerFieldMap } from "@/lib/forms";
import { isAppError } from "@/types/api";

import { useErrorText } from "./useErrorText";

/**
 * Server errors for a form: field errors go next to their inputs (via `setError`), everything
 * else is returned in `messages` for a <FormAlert>. Without `setError`, all go to `messages`.
 */
export function useServerErrors<T extends FieldValues>(
  setError?: UseFormSetError<T>,
  fields: readonly string[] = [],
  fieldMap: ServerFieldMap = {},
) {
  const errorText = useErrorText();
  const [messages, setMessages] = useState<string[]>([]);

  function show(error: unknown) {
    if (!isAppError(error) || !error.details) {
      setMessages([errorText(error)]);
      return;
    }
    setMessages(applyServerErrors(error.details, setError, fieldMap, fields));
  }

  return { messages, show, clear: () => setMessages([]) };
}
