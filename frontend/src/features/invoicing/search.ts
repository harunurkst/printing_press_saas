import { normalizeMobile } from "@/lib/mobile";

// Helpers for the memo search box. The search itself runs on the server (`?q=`, backend
// invoicing/filters.py): digits match the memo number or any part of the mobile, other text
// matches the customer's name. Keep these rules in step with that filter.

/** Element ids of the memo list's search box and the top-bar box; "/" and F3 focus them. */
export const MEMO_SEARCH_ID = "memo-search";
export const HEADER_SEARCH_ID = "header-memo-search";

const NUMBER_SEARCH = /^[\d\s+-]+$/;

/** What the user searched for, in the form used to highlight matches. */
export function searchTermFor(q: string): { kind: "number" | "name"; term: string } | null {
  const text = q.trim();
  if (!text) return null;
  if (!NUMBER_SEARCH.test(text)) return { kind: "name", term: text };
  const digits = text.replace(/\D/g, "");
  return { kind: "number", term: digits.startsWith("880") ? digits.slice(2) : digits };
}

/**
 * Enter in the search box opens a memo only when the intent is clear: the exact memo number is
 * listed, or there is a single result. `results` must belong to the current `q`.
 */
export function memoToOpenOnEnter<T extends { memo_no: number }>(
  q: string,
  results: readonly T[],
): T | null {
  const text = q.trim();
  if (!text) return null;
  if (/^\d+$/.test(text)) {
    const exact = results.find((r) => r.memo_no === Number(text));
    if (exact) return exact;
  }
  return results.length === 1 ? (results.at(0) ?? null) : null;
}

/** A complete mobile number with no memos can start a new memo for that customer. */
export function newMemoMobile(q: string): string | null {
  return NUMBER_SEARCH.test(q.trim()) ? normalizeMobile(q) : null;
}

/** Splits `text` into matching / non-matching parts (case-insensitive, literal). */
export function highlightParts(text: string, term: string): { text: string; match: boolean }[] {
  if (!term) return [{ text, match: false }];
  const parts: { text: string; match: boolean }[] = [];
  const haystack = text.toLowerCase();
  const needle = term.toLowerCase();
  let from = 0;
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, from)) {
    if (at > from) parts.push({ text: text.slice(from, at), match: false });
    parts.push({ text: text.slice(at, at + needle.length), match: true });
    from = at + needle.length;
  }
  if (from < text.length) parts.push({ text: text.slice(from), match: false });
  return parts.length ? parts : [{ text, match: false }];
}

/**
 * The memo list with `q` already searched. `open=true` makes the list behave as if Enter was
 * pressed in its own box: the exact memo or the only result opens directly.
 */
export function memoSearchHref(q: string): string | null {
  const text = q.trim();
  if (!text) return null;
  return `/dashboard/invoices/?${new URLSearchParams({ q: text, open: "true" }).toString()}`;
}
