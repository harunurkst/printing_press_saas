import { describe, expect, it } from "vitest";

import { getNavFor, isHidden } from "@/components/layout/dashboard-nav";
import { PERMISSIONS } from "@/lib/rbac/permissions";

describe("hidden features", () => {
  it("leaves the store out of the sidebar, even for the owner", () => {
    const groups = getNavFor(new Set(Object.values(PERMISSIONS))).map((g) => g.key);
    expect(groups).toEqual(["overview", "sales", "accounts", "admin"]);
  });

  it("knows which dashboard links lead to a hidden feature", () => {
    expect(isHidden("/dashboard/stock")).toBe(true);
    expect(["/dashboard/invoices/new", "/dashboard/expenses"].some(isHidden)).toBe(false);
  });
});
