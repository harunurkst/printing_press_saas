"use client";

import { AlertTriangle } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/components/ui/button";
import { useErrorText } from "@/hooks/useErrorText";

import EmptyState from "./EmptyState";

export default function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const t = useTranslations("common");
  const errorText = useErrorText();
  return (
    <EmptyState
      icon={AlertTriangle}
      title={t("loadFailed")}
      description={errorText(error)}
      action={
        onRetry && (
          <Button variant="outline" onClick={onRetry}>
            {t("retry")}
          </Button>
        )
      }
    />
  );
}
