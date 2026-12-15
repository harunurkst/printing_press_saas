import { describe, expect, it } from "vitest";

import { nextDueDateField } from "@/features/invoicing/schemas/nextDueDate";

describe("nextDueDateField", () => {
  const field = nextDueDateField("2026-01-11", "2026-01-05");
  const ok = (value: string) => field.safeParse(value).success;

  it("accepts no date, today and later", () => {
    expect(["", "2026-01-11", "2026-01-31"].every(ok)).toBe(true);
  });

  it("rejects a new past date but keeps the one already saved", () => {
    expect(ok("2026-01-10")).toBe(false);
    expect(ok("2026-01-05")).toBe(true);
  });
});
