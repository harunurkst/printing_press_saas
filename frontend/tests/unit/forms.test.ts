import { describe, expect, it, vi } from "vitest";

import { applyServerErrors } from "@/lib/forms";

describe("applyServerErrors", () => {
  it("sets mapped field errors and returns the rest as form messages", () => {
    const setError = vi.fn();
    const rest = applyServerErrors(
      {
        "customer.mobile": ["Bad mobile."],
        "items.0.unit_price": ["Too many decimals."],
        _form: ["This memo is cancelled."],
        unknown_field: ["Huh."],
      },
      setError,
      { "customer.mobile": "mobile", "items.*.unit_price": "items.*.unitPrice" },
      ["mobile", "items"],
    );
    expect(setError).toHaveBeenCalledWith("mobile", { type: "server", message: "Bad mobile." });
    expect(setError).toHaveBeenCalledWith("items.0.unitPrice", {
      type: "server",
      message: "Too many decimals.",
    });
    expect(rest).toEqual(["This memo is cancelled.", "Huh."]);
  });

  it("returns every message when there is no form to put them on", () => {
    const rest = applyServerErrors(
      { name: ["This category already exists."], _form: ["Not allowed."] },
      undefined,
      {},
      ["name"],
    );
    expect(rest).toEqual(["This category already exists.", "Not allowed."]);
  });
});
