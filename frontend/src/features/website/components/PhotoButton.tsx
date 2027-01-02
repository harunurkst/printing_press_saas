"use client";

import { ImagePlus, Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

import { PHOTO_TYPES, photoProblem } from "../photo";

/** A button that opens the file picker and hands over one checked photo. */
export default function PhotoButton({
  label,
  busy,
  onPick,
}: {
  label: string;
  busy: boolean;
  onPick: (file: File) => void;
}) {
  const t = useTranslations("website.photo");
  const input = useRef<HTMLInputElement>(null);

  function picked(file: File | undefined) {
    if (input.current) input.current.value = ""; // the same file can be chosen again
    if (!file) return;
    const problem = photoProblem(file);
    if (problem) toast.error(t(problem));
    else onPick(file);
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        className="hidden"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => picked(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        {busy ? <Loader2 className="animate-spin" /> : <ImagePlus />}
        {label}
      </Button>
    </>
  );
}
