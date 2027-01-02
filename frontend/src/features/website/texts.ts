import bn from "../../../messages/bn.json";
import en from "../../../messages/en.json";

import type { Language } from "./types";

/**
 * The public site's texts a press may reword, grouped as on the page. `key` is the message key
 * (the backend allows exactly these: backend/website/texts.py, keep in step); `id` names its
 * label under `website.texts.fields`. `long` fields get a bigger box.
 */
export type TextField = { id: string; key: string; long?: boolean };

export const TEXT_GROUPS: readonly { id: string; fields: readonly TextField[] }[] = [
  {
    id: "top",
    fields: [
      { id: "eyebrow", key: "landing.hero.eyebrow" },
      { id: "heroTitle", key: "landing.hero.title", long: true },
      { id: "heroSubtitle", key: "landing.hero.subtitle", long: true },
      { id: "primaryCta", key: "landing.hero.primaryCta" },
      { id: "secondaryCta", key: "landing.hero.secondaryCta" },
      { id: "factDesigners", key: "landing.facts.designers" },
      { id: "factPrinting", key: "landing.facts.printing" },
      { id: "factFinishing", key: "landing.facts.finishing" },
    ],
  },
  {
    id: "products",
    fields: [
      { id: "productsTitle", key: "landing.products.title" },
      { id: "productsSubtitle", key: "landing.products.subtitle", long: true },
    ],
  },
  {
    id: "services",
    fields: [
      { id: "servicesTitle", key: "landing.services.title" },
      { id: "servicesSubtitle", key: "landing.services.subtitle", long: true },
      { id: "designTitle", key: "landing.services.design.title" },
      { id: "designDescription", key: "landing.services.design.description", long: true },
      { id: "printingHeading", key: "landing.services.printing" },
      { id: "finishingHeading", key: "landing.services.finishing" },
    ],
  },
  {
    id: "contact",
    fields: [
      { id: "contactTitle", key: "landing.contact.title" },
      { id: "contactSubtitle", key: "landing.contact.subtitle", long: true },
      { id: "address", key: "landing.contact.address" },
    ],
  },
  { id: "footer", fields: [{ id: "tagline", key: "footer.tagline" }] },
];

export const TEXT_FIELDS: readonly TextField[] = TEXT_GROUPS.flatMap((g) => g.fields);

const MESSAGES: Record<Language, unknown> = { en, bn };

/** The built-in wording of a text, shown greyed in its empty box. */
export function builtinText(language: Language, key: string): string {
  let node: unknown = MESSAGES[language];
  for (const part of key.split(".")) {
    node =
      typeof node === "object" && node !== null
        ? (node as Record<string, unknown>)[part]
        : undefined;
  }
  return typeof node === "string" ? node : "";
}
