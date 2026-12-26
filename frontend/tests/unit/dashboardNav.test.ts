import { describe, expect, it } from "vitest";

import { getNavFor, isHidden } from "@/components/layout/dashboard-nav";
import { PERMISSIONS } from "@/lib/rbac/permissions";

describe("dashboard nav", () => {
  it("shows every group to the owner, the store included", () => {
    const groups = getNavFor(new Set(Object.values(PERMISSIONS))).map((g) => g.key);
    expect(groups).toEqual(["overview", "sales", "accounts", "store", "admin"]);
  });

  it("shows the store to someone who may only see stock", () => {
    const groups = getNavFor(new Set([PERMISSIONS.STOCK_VIEW])).map((g) => g.key);
    expect(groups).toEqual(["overview", "store"]);
  });

  it("hides no feature", () => {
    const links = ["/dashboard/stock", "/dashboard/invoices/new", "/dashboard/expenses"];
    expect(links.some(isHidden)).toBe(false);
  });
});
