"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";

import type { NamesInput } from "../types";

import NamesFields from "./NamesFields";

const EMPTY: NamesInput = { name_en: "", name_bn: "" };

/** Add a row by its names; cleared after a successful add. */
export default function AddNamesForm({
  idPrefix,
  label,
  busy,
  onAdd,
}: {
  idPrefix: string;
  label: string;
  busy: boolean;
  onAdd: (names: NamesInput) => Promise<boolean>;
}) {
  const t = useTranslations("website");
  const [names, setNames] = useState(EMPTY);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!names.name_en.trim()) return;
    if (await onAdd({ name_en: names.name_en.trim(), name_bn: names.name_bn.trim() })) {
      setNames(EMPTY);
    }
  }

  return (
    <form
      onSubmit={(e) => void submit(e)}
      aria-label={label}
      className="bg-muted/40 grid items-end gap-3 rounded-lg border border-dashed p-3 sm:grid-cols-[1fr_1fr_auto]"
    >
      <NamesFields idPrefix={idPrefix} value={names} onChange={setNames} />
      <Button type="submit" variant="outline" disabled={busy || !names.name_en.trim()}>
        <Plus />
        {t("add")}
      </Button>
    </form>
  );
}
