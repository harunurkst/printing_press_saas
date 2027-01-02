"use client";

import { cn } from "@/lib/utils";

import { useShownSite } from "../useShownSite";

import Contact from "./Contact";
import Hero from "./Hero";
import Products from "./Products";
import Services from "./Services";

export default function LandingPage() {
  const { site, pending } = useShownSite();
  return (
    // The built-in content is in the page for search engines; visitors see the press's own
    // content, faded in once it arrives (at most 5 seconds, then the built-in one shows).
    <div
      aria-busy={pending}
      className={cn(
        "motion-safe:transition-opacity motion-safe:duration-300",
        pending && "opacity-0",
      )}
    >
      <Hero site={site} />
      <Products site={site} />
      <Services site={site} />
      <Contact site={site} />
    </div>
  );
}
