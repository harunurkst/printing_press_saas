"use client";

import { useEffect } from "react";

import { HEADER_SEARCH_ID, MEMO_SEARCH_ID } from "@/features/invoicing/search";
import { useCan } from "@/features/rbac/hooks/useCan";
import { useRouter } from "@/i18n/navigation";
import { PERMISSIONS } from "@/lib/rbac/permissions";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName);
}

/**
 * Dashboard-wide keys for the two most common counter actions:
 * F2 = new memo, F3 = memo search ("/" also focuses it). The search box is the memo list's
 * own box when on that page, otherwise the one in the top bar.
 */
export function useGlobalShortcuts() {
  const router = useRouter();
  const { can } = useCan();
  const canCreate = can(PERMISSIONS.INVOICE_CREATE);
  const canView = can(PERMISSIONS.INVOICE_VIEW);

  useEffect(() => {
    function focusSearch(): boolean {
      // Prefer the memo list's own box; elsewhere use the top-bar box.
      const box =
        document.getElementById(MEMO_SEARCH_ID) ?? document.getElementById(HEADER_SEARCH_ID);
      if (!(box instanceof HTMLInputElement)) return false;
      box.focus();
      box.select();
      return true;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "F2" && canCreate) {
        event.preventDefault();
        router.push("/dashboard/invoices/new");
      } else if (event.key === "F3" && canView) {
        event.preventDefault(); // F3 is the browser's "find next"
        if (!focusSearch()) router.push("/dashboard/invoices");
      } else if (event.key === "/" && !isTyping(event.target) && focusSearch()) {
        event.preventDefault();
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router, canCreate, canView]);
}
