import { describe, expect, it } from "vitest";

import {
  addDays,
  formatDate,
  formatDateTime,
  lastDays,
  monthRange,
  parseDate,
  todayInDhaka,
} from "@/lib/dates";

describe("dates", () => {
  it("uses the Dhaka calendar day", () => {
    expect(todayInDhaka(new Date("2026-12-13T20:00:00Z"))).toBe("2026-12-14");
    expect(todayInDhaka(new Date("2026-12-13T17:59:00Z"))).toBe("2026-12-13");
  });

  it("returns the first and last day of a month", () => {
    expect(monthRange("2026-02-10")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(monthRange("2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
  });

  it("counts back whole days, across months and years", () => {
    expect(lastDays("2026-12-26", 7)).toEqual({ from: "2026-12-20", to: "2026-12-26" });
    expect(lastDays("2027-01-03", 7)).toEqual({ from: "2026-12-28", to: "2027-01-03" });
    expect(lastDays("2026-12-26", 1)).toEqual({ from: "2026-12-26", to: "2026-12-26" });
  });

  it("steps whole days, across months and years", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(addDays("2026-12-20", 0)).toBe("2026-12-20");
  });

  it("formats ISO dates for display", () => {
    expect(formatDate("2026-12-04")).toBe("04/12/2026");
  });

  it("formats timestamps day first, in Dhaka time", () => {
    expect(formatDateTime("2026-12-13T20:30:00Z")).toMatch(/^14\/12\/2026, 2:30\sam$/i);
  });

  it("uses English digits in Bangla", () => {
    expect(formatDateTime("2026-12-13T20:30:00Z", "bn")).not.toMatch(/[০-৯]/);
  });
});

describe("typed dates", () => {
  it.each(["14/12/2026", "14-12-2026", "14.12.2026", "14122026", " 14/12/2026 "])(
    "reads %s day first",
    (text) => expect(parseDate(text)).toBe("2026-12-14"),
  );

  it("accepts one-digit days and months", () => {
    expect(parseDate("4/1/2026")).toBe("2026-01-04");
  });

  it.each(["", "31/02/2026", "12/14/2026", "14/12/26", "2026-12-14", "14/12-2026"])(
    "rejects %j",
    (text) => expect(parseDate(text)).toBeNull(),
  );
});
