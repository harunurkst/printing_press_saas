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

/**
 * Photos bundled with the site, by the key the backend stores in `Item.builtin_image`
 * (backend/website/defaults.py). A press uses them until it uploads its own.
 */
export const BUILTIN_IMAGES: Readonly<Partial<Record<string, StaticImageData>>> = {
  "annual-calendar": annualCalendar,
  "bill-books": billBooks,
  "bottle-labels": bottleLabels,
  "cash-memo": cashMemo,
  "cloth-banner": clothBanner,
  crest,
  "die-cut-sticker": dieCutSticker,
  "die-cutting-machine": dieCuttingMachine,
  "digital-printer": digitalPrinter,
  "doctor-file": doctorFile,
  "election-poster": electionPoster,
  jersey,
  "key-rings": keyRings,
  "label-rolls": labelRolls,
  lanyards,
  leaflet,
  "mahfil-poster": mahfilPoster,
  mugs,
  "paper-cutting-machine": paperCuttingMachine,
  "perforating-machine": perforatingMachine,
  "prescription-pad": prescriptionPad,
  "pvc-banner": pvcBanner,
  "ramadan-calendar": ramadanCalendar,
  "school-khata": schoolKhata,
  "t-shirt": tShirt,
  "visiting-card": visitingCard,
};
