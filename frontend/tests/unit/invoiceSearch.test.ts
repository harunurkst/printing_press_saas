import { describe, expect, it } from "vitest";

import {
  highlightParts,
  memoSearchHref,
  memoToOpenOnEnter,
  newMemoMobile,
  searchTermFor,
} from "@/features/invoicing/search";

const row = (id: number, memo_no: number) => ({ id, memo_no });

describe("memoToOpenOnEnter", () => {
  it("opens the exact memo number when it is listed", () => {
    expect(memoToOpenOnEnter("17", [row(9, 17), row(3, 5)])).toEqual(row(9, 17));
  });

  it("opens the only result", () => {
    expect(memoToOpenOnEnter("karim", [row(4, 2)])).toEqual(row(4, 2));
  });

  it("does nothing when several results could be meant", () => {
    expect(memoToOpenOnEnter("karim", [row(4, 2), row(5, 3)])).toBeNull();
    expect(memoToOpenOnEnter("17", [row(9, 170), row(3, 5)])).toBeNull();
    expect(memoToOpenOnEnter("", [row(4, 2)])).toBeNull();
  });
});

describe("searchTermFor", () => {
  it("returns digits (country code dropped) for number searches", () => {
    expect(searchTermFor("+880 1812-45")).toEqual({ kind: "number", term: "0181245" });
    expect(searchTermFor(" 17 ")).toEqual({ kind: "number", term: "17" });
  });

  it("returns the trimmed text for name searches", () => {
    expect(searchTermFor("  Karim ")).toEqual({ kind: "name", term: "Karim" });
    expect(searchTermFor("   ")).toBeNull();
  });
});

describe("newMemoMobile", () => {
  it("offers a new memo only for a complete mobile number", () => {
    expect(newMemoMobile("+880 1711-000017")).toBe("01711000017");
    expect(newMemoMobile("01711")).toBeNull();
    expect(newMemoMobile("Karim")).toBeNull();
  });
});

describe("highlightParts", () => {
  it("marks every case-insensitive match", () => {
    expect(highlightParts("Karim karim", "KAR")).toEqual([
      { text: "Kar", match: true },
      { text: "im ", match: false },
      { text: "kar", match: true },
      { text: "im", match: false },
    ]);
  });

  it("returns the whole text when there is no term or no match", () => {
    expect(highlightParts("Rahim", "")).toEqual([{ text: "Rahim", match: false }]);
    expect(highlightParts("Rahim", "zz")).toEqual([{ text: "Rahim", match: false }]);
  });

  it("treats regex characters in the term literally", () => {
    expect(highlightParts("a+b", "+")).toEqual([
      { text: "a", match: false },
      { text: "+", match: true },
      { text: "b", match: false },
    ]);
  });
});

describe("memoSearchHref", () => {
  it("links to the memo list with the search run and Enter's auto-open", () => {
    expect(memoSearchHref(" Karim Uddin ")).toBe("/dashboard/invoices/?q=Karim+Uddin&open=true");
    expect(memoSearchHref("+880 17")).toBe("/dashboard/invoices/?q=%2B880+17&open=true");
  });

  it("returns null for an empty search", () => {
    expect(memoSearchHref("   ")).toBeNull();
  });
});
