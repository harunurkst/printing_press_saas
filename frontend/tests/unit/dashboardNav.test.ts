import { describe, expect, it } from "vitest";

import { getNavFor, isHidden } from "@/components/layout/dashboard-nav";
import { PERMISSIONS } from "@/lib/rbac/permissions";

describe("hidden features", () => {
  it("leaves accounts and store out of the sidebar, even for the owner", () => {
    const groups = getNavFor(new Set(Object.values(PERMISSIONS))).map((g) => g.key);
    expect(groups).toEqual(["overview", "sales", "admin"]);
  });

  it("knows which dashboard links lead to a hidden feature", () => {
    expect(
      ["/dashboard/expenses", "/dashboard/incomes", "/dashboard/reports"].every(isHidden),
    ).toBe(true);
    expect(["/dashboard/invoices/new", "/dashboard/invoices?due=true"].some(isHidden)).toBe(false);
  });
});
