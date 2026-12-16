"use client";

import { Phone } from "lucide-react";
import { useTranslations } from "next-intl";

/** A customer's number as a call link: on a phone it opens the dial pad with it filled in. */
export default function PhoneLink({
  mobile,
  children,
}: {
  mobile: string;
  /** What to show instead of the plain number (e.g. with a search match highlighted). */
  children?: React.ReactNode;
}) {
  const t = useTranslations("common");
  return (
    <a
      href={`tel:${mobile}`}
      aria-label={t("call", { mobile })}
      // Rows that open a memo on click must not also navigate when the number is tapped.
      onClick={(e) => e.stopPropagation()}
      className="inline-flex items-center gap-1.5 py-1 tabular-nums underline-offset-4 hover:underline"
    >
      <Phone aria-hidden className="text-primary size-3.5 shrink-0" />
      <span>{children ?? mobile}</span>
    </a>
  );
}
