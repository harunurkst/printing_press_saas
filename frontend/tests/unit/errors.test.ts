import { AxiosError } from "axios";
import { describe, expect, it } from "vitest";

import { flattenDrfErrors, normalizeError } from "@/lib/http/interceptors/errorInterceptor";

describe("flattenDrfErrors", () => {
  it("keeps top-level field errors", () => {
    expect(flattenDrfErrors({ amount: ["Too much."] })).toEqual({ amount: ["Too much."] });
  });

  it("flattens nested serializer errors into dotted keys", () => {
    expect(
      flattenDrfErrors({
        customer: { mobile: ["Invalid."] },
        items: [{}, { quantity: ["Must be > 0."] }],
      }),
    ).toEqual({ "customer.mobile": ["Invalid."], "items.1.quantity": ["Must be > 0."] });
  });

  it("keeps service errors that already use dotted keys", () => {
    expect(flattenDrfErrors({ "customer.name": ["Enter a name."] })).toEqual({
      "customer.name": ["Enter a name."],
    });
  });

  it("maps detail and non_field_errors to the form-level key", () => {
    expect(flattenDrfErrors({ detail: "Cancelled." })).toEqual({ _form: ["Cancelled."] });
    expect(flattenDrfErrors({ non_field_errors: ["Bad."] })).toEqual({ _form: ["Bad."] });
  });

  it("handles a list-level error on an array field", () => {
    expect(flattenDrfErrors({ items: ["Add at least one item."] })).toEqual({
      items: ["Add at least one item."],
    });
  });
});

describe("errors the browser detects itself", () => {
  it("carry no text, only a code the UI translates", () => {
    expect(normalizeError(new AxiosError("Network Error", "ERR_NETWORK"))).toEqual({
      message: "",
      code: "NETWORK_ERROR",
      statusCode: 0,
    });
    expect(normalizeError(new AxiosError("timeout", "ECONNABORTED"))).toMatchObject({
      message: "",
      code: "TIMEOUT",
    });
    expect(normalizeError(new Error("x is undefined"))).toMatchObject({
      message: "",
      code: "UNKNOWN_ERROR",
    });
  });
});
