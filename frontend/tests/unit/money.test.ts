import { describe, expect, it } from "vitest";

import { formatMoney, invoiceTotals, lineTotal, moneySign, toCents } from "@/lib/money";

describe("toCents", () => {
  it.each([
    ["0", 0n],
    ["1", 100n],
    ["1.5", 150n],
    ["1.50", 150n],
    ["1250.05", 125005n],
    [" 10 ", 1000n],
  ])("parses %s", (input, cents) => {
    expect(toCents(input)).toBe(cents);
  });

  it.each(["", "abc", "1.005", "-1", "1e3"])("returns null for %s", (input) => {
    expect(toCents(input)).toBeNull();
  });
});

describe("lineTotal", () => {
  it("rounds half up to the cent, like the server", () => {
    expect(lineTotal("1.5", "100.33")).toBe(15050n); // 150.495 -> 150.50
    expect(lineTotal("500", "1.50")).toBe(75000n);
    expect(lineTotal("0.333", "0.01")).toBe(0n);
  });

  it("returns null for invalid input", () => {
    expect(lineTotal("x", "1")).toBeNull();
    expect(lineTotal("1", "1.001")).toBeNull();
  });
});

describe("invoiceTotals", () => {
  it("computes subtotal, total and due", () => {
    const t = invoiceTotals(
      [
        { quantity: "2", unitPrice: "250" },
        { quantity: "1.5", unitPrice: "100.33" },
      ],
      "50",
      "100",
    );
    expect(t).toEqual({ subtotal: 65050n, total: 60050n, due: 50050n });
  });

  it("treats blank or invalid amounts as zero for the preview", () => {
    expect(invoiceTotals([{ quantity: "", unitPrice: "" }], "", "")).toEqual({
      subtotal: 0n,
      total: 0n,
      due: 0n,
    });
  });
});

describe("formatMoney", () => {
  it("uses taka sign and lakh grouping", () => {
    expect(formatMoney("1234567.5")).toBe("৳12,34,567.50");
    expect(formatMoney(15050n)).toBe("৳150.50");
    expect(formatMoney("-150.00")).toBe("-৳150.00");
  });
});

describe("moneySign", () => {
  it("reads the sign of a server amount without floats", () => {
    expect(moneySign("700.00")).toBe(1);
    expect(moneySign("0.00")).toBe(0);
    expect(moneySign("-0.00")).toBe(0);
    expect(moneySign("-150.50")).toBe(-1);
    expect(moneySign("0.01")).toBe(1);
    expect(moneySign("99999999999999999999.99")).toBe(1);
  });
});
