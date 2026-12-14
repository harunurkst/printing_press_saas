const BD_MOBILE = /^01[3-9]\d{8}$/;

/** Mirror of the backend's normalize_mobile(): "01XXXXXXXXX", or null if invalid. */
export function normalizeMobile(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("880")) digits = digits.slice(2);
  return BD_MOBILE.test(digits) ? digits : null;
}
