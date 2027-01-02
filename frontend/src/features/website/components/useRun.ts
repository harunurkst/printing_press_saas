"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import { useErrorText } from "@/hooks/useErrorText";

/**
 * Runs one editor change: `busy` while it runs, then "Saved" or the server's message as a
 * toast (list rows have no form to show an error next to).
 */
export function useRun() {
  const t = useTranslations("website");
  const errorText = useErrorText();
  const [busy, setBusy] = useState(false);

  async function run(action: () => Promise<unknown>, saved: string = t("saved")) {
    setBusy(true);
    try {
      await action();
      toast.success(saved);
      return true;
    } catch (error) {
      toast.error(errorText(error));
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { busy, run };
}
