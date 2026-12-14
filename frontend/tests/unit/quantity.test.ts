import { describe, expect, it } from "vitest";

import { formatQuantity } from "@/lib/money";
import { positiveQuantityField, quantityField } from "@/lib/validation";

describe("formatQuantity", () => {
  it.each([
    ["12.500", "12.5"],
    ["10.000", "10"],
    ["0.000", "0"],
    ["-2.500", "-2.5"],
    ["0.125", "0.125"],
    ["1234567.250", "12,34,567.25"],
    ["-0.000", "0"],
  ])("formats %s as %s", (input, out) => {
    expect(formatQuantity(input)).toBe(out);
  });
});

describe("quantity fields", () => {
  it.each(["0", "1", "1.5", "2.125", " 7 "])("quantityField accepts %s", (v) => {
    expect(quantityField.safeParse(v).success).toBe(true);
  });

  it.each(["", "-1", "1.0005", "abc", "1e3"])("quantityField rejects %s", (v) => {
    expect(quantityField.safeParse(v).success).toBe(false);
  });

  it("positiveQuantityField rejects zero", () => {
    expect(positiveQuantityField.safeParse("0").success).toBe(false);
    expect(positiveQuantityField.safeParse("0.000").success).toBe(false);
    expect(positiveQuantityField.safeParse("0.001").success).toBe(true);
  });

  it("trims the value", () => {
    expect(quantityField.parse(" 7 ")).toBe("7");
  });
});
