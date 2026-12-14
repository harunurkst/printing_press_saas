"use client";

import { AlertCircle } from "lucide-react";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { useErrorText } from "@/hooks/useErrorText";

/** Form-level errors: `messages` from useServerErrors, or a failed mutation's `error`. */
export default function FormAlert({
  messages = [],
  error,
}: {
  messages?: readonly string[];
  error?: unknown;
}) {
  const errorText = useErrorText();
  const all = error ? [...messages, errorText(error)] : messages;
  if (all.length === 0) return null;
  return (
    <Alert variant="destructive" role="alert">
      <AlertCircle />
      <AlertDescription>
        {all.map((m) => (
          <p key={m}>{m}</p>
        ))}
      </AlertDescription>
    </Alert>
  );
}
