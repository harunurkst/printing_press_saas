import { describe, expect, it } from "vitest";

import { normalizeMobile } from "@/lib/mobile";

describe("normalizeMobile (mirrors backend core/validators.py)", () => {
  it.each(["01712345678", "+8801712345678", "8801712345678", "017-1234-5678", " 01712 345678 "])(
    "accepts %s",
    (raw) => {
      expect(normalizeMobile(raw)).toBe("01712345678");
    },
  );

  it.each(["", "0171234567", "017123456789", "01212345678", "abc"])("rejects %s", (raw) => {
    expect(normalizeMobile(raw)).toBeNull();
  });
});
