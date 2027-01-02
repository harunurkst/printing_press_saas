import { Lightbulb } from "lucide-react";
import Image from "next/image";

import { cn } from "@/lib/utils";

import type { ShownItem } from "../useShownSite";

/** An item's photo filling its (relatively positioned) tile, or an icon if it has none. */
export default function SiteImage({
  item,
  alt = "",
  eager = false,
  padding = "p-2",
}: {
  item: Pick<ShownItem, "image" | "fit">;
  alt?: string;
  eager?: boolean;
  padding?: string;
}) {
  if (!item.image) {
    return (
      <div className="flex h-full items-center justify-center">
        <Lightbulb aria-hidden className="text-muted-foreground size-10" />
      </div>
    );
  }
  return (
    <Image
      src={item.image}
      alt={alt}
      fill
      sizes="(min-width: 1024px) 25vw, 50vw"
      loading={eager ? "eager" : "lazy"}
      className={cn(
        "motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105",
        item.fit === "contain" ? `object-contain ${padding}` : "object-cover",
      )}
    />
  );
}
