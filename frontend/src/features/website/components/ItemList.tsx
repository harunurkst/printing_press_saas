"use client";

import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { localName } from "@/features/landing/useShownSite";
import { cn } from "@/lib/utils";

import { useWebsiteMutation } from "../hooks/queries";
import * as api from "../services/websiteService";
import type { EditorItem, ItemKind } from "../types";

import AddNamesForm from "./AddNamesForm";
import EditDialog from "./EditDialog";
import ItemThumb from "./ItemThumb";
import PhotoButton from "./PhotoButton";
import RowActions from "./RowActions";
import { useRun } from "./useRun";

/**
 * The rows of one list on the website (top photos, a category's products, services, machines):
 * add, rename, reorder, hide, delete and, with `photos`, change their photos.
 */
export default function ItemList({
  kind,
  category,
  items,
  photos,
  addLabel,
}: {
  kind: ItemKind;
  category?: number;
  items: EditorItem[];
  photos: boolean;
  addLabel: string;
}) {
  const t = useTranslations("website");
  const locale = useLocale();
  const { busy, run } = useRun();
  const [editing, setEditing] = useState<EditorItem | null>(null);
  const create = useWebsiteMutation(api.createItem);
  const update = useWebsiteMutation(
    ({ id, ...input }: Parameters<typeof api.updateItem>[1] & { id: number }) =>
      api.updateItem(id, input),
  );
  const move = useWebsiteMutation(({ id, direction }: { id: number; direction: "up" | "down" }) =>
    api.moveItem(id, direction),
  );
  const remove = useWebsiteMutation(api.deleteItem);
  const upload = useWebsiteMutation(({ id, file }: { id: number; file: File }) =>
    api.uploadItemPhoto(id, file),
  );
  const removePhoto = useWebsiteMutation(api.removeItemPhoto);

  return (
    <div className="space-y-3">
      {items.length === 0 && <p className="text-muted-foreground text-sm">{t("emptyList")}</p>}
      {items.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {items.map((item, index) => {
            const name = localName(item, locale);
            const hasPhoto = !!(item.image_url || item.builtin_image);
            return (
              <li
                key={item.id}
                className={cn(
                  "flex flex-wrap items-center gap-3 px-3 py-2",
                  !item.is_active && "bg-muted/50",
                )}
              >
                {photos && <ItemThumb item={item} />}
                <div className="min-w-40 flex-1">
                  <p className={cn("text-sm", !item.is_active && "text-muted-foreground")}>
                    {item.name_en}
                    {!item.is_active && (
                      <Badge variant="outline" className="ms-2">
                        {t("hidden")}
                      </Badge>
                    )}
                  </p>
                  {item.name_bn && (
                    <p lang="bn" className="text-muted-foreground text-sm">
                      {item.name_bn}
                    </p>
                  )}
                </div>
                {photos && (
                  <div className="flex items-center gap-1">
                    <PhotoButton
                      label={hasPhoto ? t("photo.change") : t("photo.add")}
                      busy={busy}
                      onPick={(file) =>
                        void run(() => upload.mutateAsync({ id: item.id, file }), t("photo.saved"))
                      }
                    />
                    {hasPhoto && (
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        aria-label={t("photo.remove", { name })}
                        title={t("photo.remove", { name })}
                        onClick={() => void run(() => removePhoto.mutateAsync(item.id))}
                      >
                        <X />
                      </Button>
                    )}
                  </div>
                )}
                <RowActions
                  name={name}
                  isFirst={index === 0}
                  isLast={index === items.length - 1}
                  isActive={item.is_active}
                  busy={busy}
                  onMove={(direction) =>
                    void run(() => move.mutateAsync({ id: item.id, direction }))
                  }
                  onEdit={() => setEditing(item)}
                  onToggle={() =>
                    void run(() => update.mutateAsync({ id: item.id, is_active: !item.is_active }))
                  }
                  onDelete={() => void run(() => remove.mutateAsync(item.id), t("deleted"))}
                />
              </li>
            );
          })}
        </ul>
      )}

      <AddNamesForm
        idPrefix={`add-${kind}-${category ?? "all"}`}
        label={addLabel}
        busy={busy}
        onAdd={(names) => run(() => create.mutateAsync({ kind, category, ...names }), t("added"))}
      />

      {editing && (
        <EditDialog
          title={t("row.edit", { name: localName(editing, locale) })}
          initial={editing}
          withPhotoOptions={photos}
          busy={busy}
          onSave={(input) => run(() => update.mutateAsync({ id: editing.id, ...input }))}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
