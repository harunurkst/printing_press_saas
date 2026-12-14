import { createTranslator } from "next-intl";
import { describe, expect, it } from "vitest";

import { DASHBOARD_NAV } from "@/components/layout/dashboard-nav";

import bn from "../../messages/bn.json";
import en from "../../messages/en.json";

type Tree = { [key: string]: string | Tree };

/** Every leaf as "a.b.c" -> text. */
function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === "string") out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

/** ICU argument names used in a message, e.g. "Memo #{memo}" -> ["memo"]. */
function args(message: string): string[] {
  const names = [...message.matchAll(/\{\s*([a-zA-Z]\w*)\s*[,}]/g)].map(([, name]) => name);
  return [...new Set(names)].sort();
}

const enFlat = flatten(en as Tree);
const bnFlat = flatten(bn as Tree);

describe("translations", () => {
  it("bn.json has exactly the keys of en.json", () => {
    expect([...bnFlat.keys()].sort()).toEqual([...enFlat.keys()].sort());
  });

  it("every Bangla message uses the same placeholders as the English one", () => {
    const mismatched = [...enFlat]
      .filter(
        ([key, text]) =>
          bnFlat.has(key) && args(bnFlat.get(key) ?? "").join() !== args(text).join(),
      )
      .map(([key]) => key);
    expect(mismatched).toEqual([]);
  });

  it("no Bangla message is left empty", () => {
    expect([...bnFlat].filter(([, text]) => !text.trim()).map(([key]) => key)).toEqual([]);
  });
});

describe("digits stay English in Bangla", () => {
  const t = createTranslator({ locale: "bn", messages: bn });

  it("numbers passed to messages print as 0-9", () => {
    expect(t("invoicing.detail.title", { memo: 1234 })).toBe("মেমো #1234");
    expect(t("common.pager.status", { page: 2, pages: 10, count: 456 })).toMatch(/2 \/ 10.*456/);
    expect(t("invoicing.list.count", { count: 27 })).toContain("27");
    expect(t("invoicing.list.count", { count: 27 })).not.toMatch(/[০-৯]/);
  });

  // A plural's `#` and `{x, number}` format with the locale's digits (২৭); plain `{x}` does
  // not. ("Memo #{memo}" is a literal "#".)
  it("no message formats numbers with the locale", () => {
    const localized = [...flatten(bn as Tree), ...flatten(en as Tree)].filter(
      ([, text]) => (/\bplural\b/.test(text) && /#(?!\{)/.test(text)) || /,\s*number\b/.test(text),
    );
    expect(localized.map(([key]) => key)).toEqual([]);
  });
});

describe("sidebar labels", () => {
  it("every nav group and item has a text label in both languages", () => {
    for (const messages of [en, bn]) {
      const { groups, items } = messages.dashboard.nav as Record<string, Record<string, unknown>>;
      for (const group of DASHBOARD_NAV) {
        expect(typeof groups[group.key], group.key).toBe("string");
        for (const item of group.items) expect(typeof items[item.key], item.key).toBe("string");
      }
    }
  });
});
