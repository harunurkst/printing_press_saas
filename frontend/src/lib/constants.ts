export const SITE_NAME = "Al Karim Printers";
export const SITE_DESCRIPTION = "Business management software for Al Karim Printers.";

/** The head and foot of the printed memo: fixed text, the same in both languages. */
export const MEMO_DETAILS = {
  name: SITE_NAME,
  tagline: "A solution of the best quality for printing",
  proprietor: "জি এম তাওহিদ আনোয়ার",
  address: "ফায়ার সার্ভিসের সামনের গলি, কুষ্টিয়া।",
  phones: "01306811-751, 01858-719797, 01627770518",
  email: "alkarimpbd@gmail.com",
  facebook: "fb.com/alkarimkst",
};

/** Contacts on the public site (the address is translated: `landing.contact.address`). */
export const CONTACT: { phones: string[]; whatsapp: string } = {
  phones: ["01306811751", "01858719797", "01627770518"],
  whatsapp: "", // 11 digits; blank hides the button
};
