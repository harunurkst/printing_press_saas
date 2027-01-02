/** API shapes of the public site (GET /site/) and its editor (GET /website/). */

export type ImageFit = "cover" | "contain";
export type ItemKind = "hero" | "product" | "printing" | "finishing" | "machine";
export type Language = "en" | "bn";

/** Reworded texts by language, then by message key (see `TEXT_FIELDS`). */
export type SiteTexts = Partial<Record<Language, Record<string, string>>>;

export type SiteItem = {
  id: number;
  name_en: string;
  name_bn: string;
  /** An uploaded photo ("/media/..."), else `builtin_image`, else no photo. */
  image_url: string | null;
  builtin_image: string;
  fit: ImageFit;
  white_background: boolean;
};

export type SiteCategory = { id: number; name_en: string; name_bn: string; products: SiteItem[] };

export type SiteSettings = {
  site_name: string;
  logo_url: string | null;
  phones: string[];
  whatsapp: string;
  designer_count: number;
  texts: SiteTexts;
};

export type PublicSite = SiteSettings & {
  hero: SiteItem[];
  categories: SiteCategory[];
  printing: SiteItem[];
  finishing: SiteItem[];
  machines: SiteItem[];
};

export type EditorItem = SiteItem & {
  kind: ItemKind;
  category: number | null;
  position: number;
  is_active: boolean;
};

export type EditorCategory = Omit<SiteCategory, "products"> & {
  position: number;
  is_active: boolean;
  products: EditorItem[];
};

export type EditorSite = SiteSettings & {
  /** Whether this server's public pages show this press's website. */
  is_public: boolean;
  hero: EditorItem[];
  categories: EditorCategory[];
  printing: EditorItem[];
  finishing: EditorItem[];
  machines: EditorItem[];
};

export type SettingsInput = Partial<Omit<SiteSettings, "logo_url">>;
export type NamesInput = { name_en: string; name_bn: string };
export type ItemInput = NamesInput & {
  kind: ItemKind;
  category?: number;
  fit?: ImageFit;
  white_background?: boolean;
};
export type ItemUpdate = Partial<
  NamesInput & { fit: ImageFit; white_background: boolean; is_active: boolean }
>;
export type CategoryUpdate = Partial<NamesInput & { is_active: boolean }>;
export type Direction = "up" | "down";
