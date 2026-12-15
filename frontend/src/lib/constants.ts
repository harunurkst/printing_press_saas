export const SITE_NAME = "Al Karim Printers";
export const SITE_DESCRIPTION = "Business management software for Al Karim Printers.";

/**
 * Contacts on the public site (the address is translated: `landing.contact.address`). The memo
 * takes its own from Settings, which the signed-out site can't read.
 */
export const CONTACT: { phones: string[]; whatsapp: string } = {
  phones: ["01306811751", "01858719797", "01627770518"],
  whatsapp: "", // 11 digits; blank hides the button
};
