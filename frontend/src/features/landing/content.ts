import type { ImageFit } from "@/features/website/types";

/**
 * The built-in website, shown until the server's content arrives and whenever it can't be had
 * (no press set up yet, offline). The same content every press starts with in the dashboard
 * (backend/website/defaults.py). Names are keys under `landing.items` / `landing.categories` /
 * `landing.services.items`; `image` is a key of BUILTIN_IMAGES.
 */
type Builtin = { key: string; image?: string; fit?: ImageFit; white?: boolean };

export const BUILTIN_CATEGORIES: readonly { key: string; products: readonly Builtin[] }[] = [
  {
    key: "banners",
    products: [
      { key: "clothBanner", image: "cloth-banner", fit: "contain" },
      { key: "pvcBanner", image: "pvc-banner", fit: "contain" },
      { key: "mahfilPoster", image: "mahfil-poster" },
      { key: "electionPoster", image: "election-poster" },
    ],
  },
  {
    key: "education",
    products: [
      { key: "annualCalendar", image: "annual-calendar" },
      { key: "ramadanCalendar", image: "ramadan-calendar" },
      { key: "schoolBooks", image: "school-khata", fit: "contain", white: true },
    ],
  },
  {
    key: "office",
    products: [
      { key: "visitingCard", image: "visiting-card" },
      { key: "cashMemo", image: "cash-memo" },
      { key: "billBook", image: "bill-books" },
      { key: "leaflet", image: "leaflet" },
      { key: "prescriptionPad", image: "prescription-pad" },
      { key: "doctorFile", image: "doctor-file" },
      { key: "lanyard", image: "lanyards" },
    ],
  },
  {
    key: "stickers",
    products: [
      { key: "dieCutSticker", image: "die-cut-sticker" },
      { key: "bottleLabel", image: "bottle-labels" },
      { key: "labelRoll", image: "label-rolls" },
    ],
  },
  {
    key: "gifts",
    products: [
      { key: "crest", image: "crest" },
      { key: "jersey", image: "jersey" },
      { key: "tShirt", image: "t-shirt" },
      { key: "mug", image: "mugs", fit: "contain", white: true },
      { key: "keyRing", image: "key-rings" },
      { key: "lightingBoard" },
    ],
  },
];

export const BUILTIN_HERO: readonly Builtin[] = [
  { key: "labelRoll", image: "label-rolls" },
  { key: "visitingCard", image: "visiting-card" },
  { key: "crest", image: "crest" },
];

export const BUILTIN_PRINTING = ["digital", "clothBanner", "offset", "metal"] as const;

export const BUILTIN_FINISHING = [
  "paperCutting",
  "dieCutting",
  "perforating",
  "lamination",
  "binding",
] as const;

export const BUILTIN_MACHINES: readonly Builtin[] = [
  { key: "digital", image: "digital-printer", fit: "contain", white: true },
  { key: "paperCutting", image: "paper-cutting-machine", white: true },
  { key: "dieCutting", image: "die-cutting-machine", fit: "contain", white: true },
  { key: "perforating", image: "perforating-machine", fit: "contain", white: true },
];

export const BUILTIN_DESIGNER_COUNT = 7;
