"use client";

import type { StaticImageData } from "next/image";
import { useLocale, useTranslations } from "next-intl";

import { usePublicSite } from "@/features/website/hooks/queries";
import type { ImageFit, PublicSite, SiteItem } from "@/features/website/types";
import { CONTACT, SITE_NAME } from "@/lib/constants";

import { BUILTIN_IMAGES } from "./builtinImages";
import {
  BUILTIN_CATEGORIES,
  BUILTIN_DESIGNER_COUNT,
  BUILTIN_FINISHING,
  BUILTIN_HERO,
  BUILTIN_MACHINES,
  BUILTIN_PRINTING,
} from "./content";

export type ShownItem = {
  key: string;
  name: string;
  image: string | StaticImageData | null;
  fit: ImageFit;
  whiteBackground: boolean;
};

/** The website as the landing components draw it, in the visitor's language. */
export type ShownSite = {
  siteName: string;
  logoUrl: string | null;
  phones: string[];
  whatsapp: string;
  designerCount: number;
  hero: ShownItem[];
  categories: { key: string; name: string; products: ShownItem[] }[];
  printing: ShownItem[];
  finishing: ShownItem[];
  machines: ShownItem[];
  /** A text by its message key: the press's own wording, else the built-in one. */
  text: (key: string) => string;
};

/** Which photo an item shows: its uploaded one, else a bundled one, else none. */
export function itemImage(item: Pick<SiteItem, "image_url" | "builtin_image">) {
  return item.image_url ?? BUILTIN_IMAGES[item.builtin_image] ?? null;
}

/** The name in `locale`; a Bangla name left blank shows the English one. */
export function localName(item: { name_en: string; name_bn: string }, locale: string) {
  return (locale === "bn" && item.name_bn) || item.name_en;
}

/**
 * The site to draw, and whether it is still loading. The static page is built with the
 * built-in content; the press's own content replaces it once the server answers.
 */
export function useShownSite(): { site: ShownSite; pending: boolean } {
  const query = usePublicSite();
  const locale = useLocale();
  const t = useTranslations();
  const data = query.data;
  const site = data ? fromServer(data, locale, t) : builtin(t);
  return { site, pending: query.isPending };
}

type Translate = ReturnType<typeof useTranslations>;

function fromServer(data: PublicSite, locale: string, t: Translate): ShownSite {
  const own: Partial<Record<string, string>> = data.texts[locale === "bn" ? "bn" : "en"] ?? {};
  const count = data.designer_count;
  const shown = (item: SiteItem): ShownItem => ({
    key: String(item.id),
    name: localName(item, locale),
    image: itemImage(item),
    fit: item.fit,
    whiteBackground: item.white_background,
  });
  return {
    siteName: data.site_name || SITE_NAME,
    logoUrl: data.logo_url,
    phones: data.phones,
    whatsapp: data.whatsapp,
    designerCount: count,
    hero: data.hero.map(shown),
    categories: data.categories.map((c) => ({
      key: String(c.id),
      name: localName(c, locale),
      products: c.products.map(shown),
    })),
    printing: data.printing.map(shown),
    finishing: data.finishing.map(shown),
    machines: data.machines.map(shown),
    // `{count}` in a press's own text becomes the number of designers, as in the built-in one.
    text: (key) => own[key]?.replaceAll("{count}", String(count)) ?? t(key, { count }),
  };
}

function builtin(t: Translate): ShownSite {
  const item =
    (namespace: string) =>
    ({
      key,
      image,
      fit = "cover",
      white = false,
    }: {
      key: string;
      image?: string;
      fit?: ImageFit;
      white?: boolean;
    }): ShownItem => ({
      key,
      name: t(`${namespace}.${key}`),
      image: (image && BUILTIN_IMAGES[image]) || null,
      fit,
      whiteBackground: white,
    });
  const service = (key: string) => item("landing.services.items")({ key });
  const count = BUILTIN_DESIGNER_COUNT;
  return {
    siteName: SITE_NAME,
    logoUrl: null,
    phones: CONTACT.phones,
    whatsapp: CONTACT.whatsapp,
    designerCount: count,
    hero: BUILTIN_HERO.map(item("landing.items")),
    categories: BUILTIN_CATEGORIES.map((c) => ({
      key: c.key,
      name: t(`landing.categories.${c.key}`),
      products: c.products.map(item("landing.items")),
    })),
    printing: BUILTIN_PRINTING.map(service),
    finishing: BUILTIN_FINISHING.map(service),
    machines: BUILTIN_MACHINES.map(item("landing.services.items")),
    text: (key) => t(key, { count }),
  };
}
