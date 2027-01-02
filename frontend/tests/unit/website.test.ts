import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { BUILTIN_IMAGES } from "@/features/landing/builtinImages";
import { localName } from "@/features/landing/useShownSite";
import { photoProblem } from "@/features/website/photo";
import { builtinText, TEXT_FIELDS } from "@/features/website/texts";

const backend = (path: string) =>
  readFileSync(resolve(__dirname, "../../../backend", path), "utf8");

describe("website texts", () => {
  it("are exactly the keys the backend accepts", () => {
    const keys = [...backend("website/texts.py").matchAll(/^ {4}"([\w.]+)",$/gm)].map((m) => m[1]);
    expect(TEXT_FIELDS.map((f) => f.key)).toEqual(keys);
  });

  it("each have built-in wording in both languages", () => {
    for (const { key } of TEXT_FIELDS) {
      expect(builtinText("en", key), key).not.toBe("");
      expect(builtinText("bn", key), key).not.toBe("");
    }
  });
});

describe("built-in photos", () => {
  it("cover every photo the backend's starting content names", () => {
    // Rows are (name_en, name_bn, photo, fit, white): the photo is the string before the fit.
    const rows = backend("website/defaults.py").matchAll(/"([a-z-]*)",\s+"(?:cover|contain)"/g);
    const names = [...rows].map((m) => m[1]).filter(Boolean);
    expect(names.length).toBeGreaterThan(20);
    for (const name of names) expect(BUILTIN_IMAGES[name], name).toBeDefined();
  });
});

describe("localName", () => {
  it("uses the Bangla name on Bangla pages and falls back to English", () => {
    expect(localName({ name_en: "Mug", name_bn: "মগ" }, "bn")).toBe("মগ");
    expect(localName({ name_en: "Mug", name_bn: "" }, "bn")).toBe("Mug");
    expect(localName({ name_en: "Mug", name_bn: "মগ" }, "en")).toBe("Mug");
  });
});

describe("photoProblem", () => {
  const file = (type: string, size: number) => new File([new Uint8Array(size)], "x", { type });
  it("accepts small JPG, PNG and WebP photos only", () => {
    expect(photoProblem(file("image/png", 10))).toBeNull();
    expect(photoProblem(file("image/gif", 10))).toBe("type");
    expect(photoProblem(file("image/jpeg", 5 * 1024 * 1024 + 1))).toBe("size");
  });
});
