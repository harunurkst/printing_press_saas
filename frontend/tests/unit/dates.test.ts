import { describe, expect, it } from "vitest";

import { formatDate, monthRange, todayInDhaka } from "@/lib/dates";

describe("dates", () => {
  it("uses the Dhaka calendar day", () => {
    expect(todayInDhaka(new Date("2026-12-13T20:00:00Z"))).toBe("2026-12-14");
    expect(todayInDhaka(new Date("2026-12-13T17:59:00Z"))).toBe("2026-12-13");
  });

  it("returns the first and last day of a month", () => {
    expect(monthRange("2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("formats ISO dates for display", () => {
    expect(formatDate("2026-12-14")).toBe("14 Dec 2026");
  });
});

describe("display language", () => {
  it("shows Bangla month names with English digits", () => {
    const text = formatDate("2026-12-14", "bn");
    expect(text).toContain("14");
    expect(text).toContain("2026");
    expect(text).toMatch(/ডিসে/);
    expect(text).not.toMatch(/[০-৯]/); // no Bangla digits
  });

  it("is English by default", () => {
    expect(formatDate("2026-12-14")).toBe("14 Dec 2026");
  });
});
