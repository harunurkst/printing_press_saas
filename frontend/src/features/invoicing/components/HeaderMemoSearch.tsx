"use client";

import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type KeyboardEvent } from "react";

import { Input } from "@/components/ui/input";
import { useRouter } from "@/i18n/navigation";

import { HEADER_SEARCH_ID, memoSearchHref } from "../search";

/**
 * Top-bar memo search, available on every dashboard page. It only hands the text to the memo
 * list (one search screen to maintain); Enter there opens the memo when the match is clear.
 */
export default function HeaderMemoSearch() {
  const t = useTranslations("invoicing.list");
  const router = useRouter();
  const [q, setQ] = useState("");

  function submit(event: FormEvent) {
    event.preventDefault();
    const href = memoSearchHref(q);
    if (!href) return;
    setQ("");
    router.push(href);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key !== "Escape") return;
    if (q) setQ("");
    else event.currentTarget.blur();
  }

  return (
    // Hidden on screens that have their own memo search box (#memo-search = MEMO_SEARCH_ID, the
    // memo list): two boxes on one screen confuse.
    <form
      role="search"
      onSubmit={submit}
      className="relative hidden w-72 sm:block [body:has(#memo-search)_&]:hidden"
    >
      <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2" />
      <Input
        id={HEADER_SEARCH_ID}
        type="search"
        aria-label={t("searchLabel")}
        placeholder={t("headerSearchPlaceholder")}
        className="h-9 pr-10 pl-8 [&::-webkit-search-cancel-button]:hidden"
        autoComplete="off"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <kbd className="bg-muted text-muted-foreground pointer-events-none absolute top-1/2 right-2 -translate-y-1/2 rounded border px-1.5 text-[10px]">
        F3
      </kbd>
    </form>
  );
}
