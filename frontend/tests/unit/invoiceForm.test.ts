import { describe, expect, it } from "vitest";

import {
  EMPTY_ITEM,
  invoiceFormSchema,
  makeInvoiceFormSchema,
  toCreateInput,
  type InvoiceFormValues,
} from "@/features/invoicing/schemas/invoiceForm";

const valid: InvoiceFormValues = {
  mobile: "+880 1712-345678",
  name: "Rahim",
  address: "",
  date: "2026-12-14",
  deliveryDate: "2026-12-16",
  paymentDueDate: "",
  items: [
    { section: "3", description: "Visiting card", gsm: "300", quantity: "500", unitPrice: "1.50" },
    { section: "4", description: "Binding", gsm: "", quantity: "1", unitPrice: "0" },
  ],
  discount: "",
  advance: "300",
  advanceMethod: "bkash",
  note: "",
};

describe("invoiceFormSchema", () => {
  it("accepts a valid memo", () => {
    expect(invoiceFormSchema.safeParse(valid).success).toBe(true);
  });

  it("allows an advance that also pays the previous due", () => {
    const schema = makeInvoiceFormSchema(50_000n); // ৳500 previous due on a ৳750 memo
    expect(schema.safeParse({ ...valid, advance: "1250" }).success).toBe(true);
    expect(schema.safeParse({ ...valid, advance: "1250.01" }).success).toBe(false);
  });

  it("rejects advance above the total and discount above the subtotal", () => {
    const result = invoiceFormSchema.safeParse({ ...valid, discount: "751", advance: "1" });
    const paths = result.error?.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["discount", "advance"]));
  });

  it("rejects an empty item, bad mobile and zero quantity", () => {
    const result = invoiceFormSchema.safeParse({
      ...valid,
      mobile: "123",
      items: [
        EMPTY_ITEM,
        { section: "3", description: "x", gsm: "", quantity: "0", unitPrice: "1" },
      ],
    });
    const paths = result.error?.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(
      expect.arrayContaining([
        "mobile",
        "items.0.section",
        "items.0.description",
        "items.0.unitPrice",
        "items.1.quantity",
      ]),
    );
  });
});

describe("gsm", () => {
  it.each(["0", "-80", "80.5", "abc", "40000"])("rejects %s", (gsm) => {
    const items = [{ section: "3", description: "Card", gsm, quantity: "1", unitPrice: "10" }];
    const result = invoiceFormSchema.safeParse({ ...valid, items });
    expect(result.error?.issues.map((i) => i.path.join("."))).toContain("items.0.gsm");
  });
});

describe("promised dates", () => {
  it("are optional", () => {
    const result = invoiceFormSchema.safeParse({ ...valid, deliveryDate: "", paymentDueDate: "" });
    expect(result.success).toBe(true);
  });

  it("cannot be before the memo date", () => {
    const result = invoiceFormSchema.safeParse({
      ...valid,
      deliveryDate: "2026-12-13",
      paymentDueDate: "2026-12-01",
    });
    const paths = result.error?.issues.map((i) => i.path.join("."));
    expect(paths).toEqual(expect.arrayContaining(["deliveryDate", "paymentDueDate"]));
  });
});

describe("toCreateInput", () => {
  it("maps form values to the API payload", () => {
    expect(toCreateInput(valid)).toEqual({
      customer: { mobile: "+880 1712-345678", name: "Rahim", address: "" },
      date: "2026-12-14",
      delivery_date: "2026-12-16",
      payment_due_date: null,
      items: [
        { section: 3, description: "Visiting card", gsm: 300, quantity: "500", unit_price: "1.50" },
        { section: 4, description: "Binding", gsm: null, quantity: "1", unit_price: "0" },
      ],
      discount: "0",
      note: "",
      advance_amount: "300",
      advance_method: "bkash",
    });
  });
});
