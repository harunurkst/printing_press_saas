"use client";

import { parseAsInteger, useQueryState } from "nuqs";

/** Detail pages are /x/view/?id=12 (a static export can't pre-build a page per id). */
export function useIdParam(): number | null {
  const [id] = useQueryState("id", parseAsInteger);
  return id !== null && id > 0 ? id : null;
}
