import type { StaticImageData } from "next/image";

import annualCalendar from "./images/annual-calendar.jpg";
import billBooks from "./images/bill-books.jpg";
import bottleLabels from "./images/bottle-labels.jpg";
import cashMemo from "./images/cash-memo.jpg";
import clothBanner from "./images/cloth-banner.jpg";
import crest from "./images/crest.jpg";
import dieCutSticker from "./images/die-cut-sticker.jpg";
import dieCuttingMachine from "./images/die-cutting-machine.jpg";
import digitalPrinter from "./images/digital-printer.jpg";
import doctorFile from "./images/doctor-file.jpg";
import electionPoster from "./images/election-poster.jpg";
import jersey from "./images/jersey.jpg";
import keyRings from "./images/key-rings.jpg";
import labelRolls from "./images/label-rolls.jpg";
import lanyards from "./images/lanyards.jpg";
import leaflet from "./images/leaflet.jpg";
import mahfilPoster from "./images/mahfil-poster.jpg";
import mugs from "./images/mugs.jpg";
import paperCuttingMachine from "./images/paper-cutting-machine.jpg";
import perforatingMachine from "./images/perforating-machine.jpg";
import prescriptionPad from "./images/prescription-pad.jpg";
import pvcBanner from "./images/pvc-banner.jpg";
import ramadanCalendar from "./images/ramadan-calendar.jpg";
import schoolKhata from "./images/school-khata.jpg";
import tShirt from "./images/t-shirt.jpg";
import visitingCard from "./images/visiting-card.jpg";

// `key` is the message key under `landing.items`. `contain` keeps the whole picture visible
// (designs with text near the edges); the default fills the tile.
// `onWhite` marks cut-out pictures with a white background, which need a white tile.
type Product = { key: string; image?: StaticImageData; contain?: boolean; onWhite?: boolean };

export const CATEGORIES = [
  {
    key: "banners",
    products: [
      { key: "clothBanner", image: clothBanner, contain: true },
      { key: "pvcBanner", image: pvcBanner, contain: true },
      { key: "mahfilPoster", image: mahfilPoster },
      { key: "electionPoster", image: electionPoster },
    ],
  },
  {
    key: "education",
    products: [
      { key: "annualCalendar", image: annualCalendar },
      { key: "ramadanCalendar", image: ramadanCalendar },
      { key: "schoolBooks", image: schoolKhata, contain: true, onWhite: true },
    ],
  },
  {
    key: "office",
    products: [
      { key: "visitingCard", image: visitingCard },
      { key: "cashMemo", image: cashMemo },
      { key: "billBook", image: billBooks },
      { key: "leaflet", image: leaflet },
      { key: "prescriptionPad", image: prescriptionPad },
      { key: "doctorFile", image: doctorFile },
      { key: "lanyard", image: lanyards },
    ],
  },
  {
    key: "stickers",
    products: [
      { key: "dieCutSticker", image: dieCutSticker },
      { key: "bottleLabel", image: bottleLabels },
      { key: "labelRoll", image: labelRolls },
    ],
  },
  {
    key: "gifts",
    products: [
      { key: "crest", image: crest },
      { key: "jersey", image: jersey },
      { key: "tShirt", image: tShirt },
      { key: "mug", image: mugs, contain: true, onWhite: true },
      { key: "keyRing", image: keyRings },
      { key: "lightingBoard" },
    ],
  },
] as const satisfies readonly { key: string; products: readonly Product[] }[];

export const HERO_IMAGES = {
  main: { key: "labelRoll", image: labelRolls },
  side: [
    { key: "visitingCard", image: visitingCard },
    { key: "crest", image: crest },
  ],
} as const;

export const PRINTING_SERVICES = ["digital", "clothBanner", "offset", "metal"] as const;

export const FINISHING_SERVICES = [
  "paperCutting",
  "dieCutting",
  "perforating",
  "lamination",
  "binding",
] as const;

export const MACHINES = [
  { key: "digital", image: digitalPrinter },
  { key: "paperCutting", image: paperCuttingMachine },
  { key: "dieCutting", image: dieCuttingMachine },
  { key: "perforating", image: perforatingMachine },
] as const;

export const DESIGNER_COUNT = 7;
