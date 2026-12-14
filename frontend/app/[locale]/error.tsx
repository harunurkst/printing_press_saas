"use client";

import ErrorState from "@/components/feedback/ErrorState";

export default function Error({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <main className="flex min-h-svh items-center justify-center p-4">
      <ErrorState error={error} onRetry={reset} />
    </main>
  );
}
