import type { Metadata } from "next";
import { Suspense } from "react";

import LoginForm from "@/features/auth/components/LoginForm";
import { initLocale, titleFrom } from "@/i18n/static";

export function generateMetadata({ params }: PageProps<"/[locale]/login">): Promise<Metadata> {
  return titleFrom(params, "auth.login", "title");
}

export default async function LoginPage({ params }: PageProps<"/[locale]/login">) {
  await initLocale(params);
  return (
    // LoginForm reads ?next= from the URL, which needs a Suspense boundary in a static export.
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
