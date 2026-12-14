import { describe, expect, it } from "vitest";

import { PERMISSIONS as P, isPermission } from "@/lib/rbac/permissions";
import { satisfies } from "@/lib/rbac/policy";

describe("satisfies", () => {
  const granted = new Set([P.INVOICE_VIEW, P.INVOICE_CREATE]);

  it("checks single, anyOf and allOf requirements", () => {
    expect(satisfies(granted, { permission: P.INVOICE_VIEW })).toBe(true);
    expect(satisfies(granted, { permission: P.INVOICE_PAY })).toBe(false);
    expect(satisfies(granted, { anyOf: [P.INVOICE_PAY, P.INVOICE_CREATE] })).toBe(true);
    expect(satisfies(granted, { allOf: [P.INVOICE_VIEW, P.INVOICE_PAY] })).toBe(false);
  });

  it("denies everything for an empty set", () => {
    expect(satisfies(new Set(), { anyOf: [P.INVOICE_VIEW] })).toBe(false);
  });

  it("recognises only catalog permissions", () => {
    expect(isPermission("invoice.view")).toBe(true);
    expect(isPermission("orders:read")).toBe(false);
  });
});
