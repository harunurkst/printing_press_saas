import { ImageOff } from "lucide-react";
import Image from "next/image";

import { itemImage } from "@/features/landing/useShownSite";
import { cn } from "@/lib/utils";

import type { EditorItem } from "../types";

/** A small preview of an item's photo, as the website draws it. */
export default function ItemThumb({ item }: { item: EditorItem }) {
  const image = itemImage(item);
  return (
    <div
      className={cn(
        "relative size-14 shrink-0 overflow-hidden rounded-md border",
        item.white_background ? "bg-surface-base" : "bg-muted",
      )}
    >
      {image ? (
        <Image
          src={image}
          alt=""
          fill
          sizes="56px"
          className={item.fit === "contain" ? "object-contain p-1" : "object-cover"}
        />
      ) : (
        <ImageOff aria-hidden className="text-muted-foreground absolute inset-0 m-auto size-5" />
      )}
    </div>
  );
}
