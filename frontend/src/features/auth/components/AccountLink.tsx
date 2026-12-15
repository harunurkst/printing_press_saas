"use client";

import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";

import { Link } from "@/i18n/navigation";

import { useSessionQuery } from "../hooks/useSessionQuery";

/**
 * Public-site link: "Dashboard" for a signed-in user, otherwise "Sign in". The page is static, so
 * it starts as "Sign in" and switches once the API confirms a session.
 */
export default function AccountLink(props: Omit<ComponentProps<typeof Link>, "href" | "children">) {
  const t = useTranslations("nav");
  const session = useSessionQuery();
  // A failed re-check (signed out elsewhere) keeps the old data, so look at the status too.
  const signedIn = session.isSuccess;

  return (
    <Link {...props} href={signedIn ? "/dashboard" : "/login"}>
      {t(signedIn ? "dashboard" : "signIn")}
    </Link>
  );
}
