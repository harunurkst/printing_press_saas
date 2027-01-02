"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { localName } from "@/features/landing/useShownSite";
import { cn } from "@/lib/utils";

import { useWebsiteMutation } from "../hooks/queries";
import * as api from "../services/websiteService";
import type { CategoryUpdate, Direction, EditorCategory } from "../types";

import AddNamesForm from "./AddNamesForm";
import EditDialog from "./EditDialog";
import ItemList from "./ItemList";
import RowActions from "./RowActions";
import { useRun } from "./useRun";

/** Categories, each with its products. */
export default function ProductsTab({ categories }: { categories: EditorCategory[] }) {
  const t = useTranslations("website");
  const locale = useLocale();
  const { busy, run } = useRun();
  const [editing, setEditing] = useState<EditorCategory | null>(null);
  const create = useWebsiteMutation(api.createCategory);
  const update = useWebsiteMutation(({ id, ...input }: CategoryUpdate & { id: number }) =>
    api.updateCategory(id, input),
  );
  const move = useWebsiteMutation(({ id, direction }: { id: number; direction: Direction }) =>
    api.moveCategory(id, direction),
  );
  const remove = useWebsiteMutation(api.deleteCategory);

  return (
    <div className="space-y-4">
      <p className="text-muted-foreground text-sm">{t("products.hint")}</p>
      {categories.map((category, index) => {
        const name = localName(category, locale);
        return (
          <Card key={category.id} className={cn(!category.is_active && "opacity-75")}>
            <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base">
                  {category.name_en}
                  {!category.is_active && (
                    <Badge variant="outline" className="ms-2">
                      {t("hidden")}
                    </Badge>
                  )}
                </CardTitle>
                {category.name_bn && (
                  <p lang="bn" className="text-muted-foreground text-sm">
                    {category.name_bn}
                  </p>
                )}
              </div>
              <RowActions
                name={name}
                isFirst={index === 0}
                isLast={index === categories.length - 1}
                isActive={category.is_active}
                busy={busy}
                onMove={(direction) =>
                  void run(() => move.mutateAsync({ id: category.id, direction }))
                }
                onEdit={() => setEditing(category)}
                onToggle={() =>
                  void run(() =>
                    update.mutateAsync({ id: category.id, is_active: !category.is_active }),
                  )
                }
                onDelete={() => void run(() => remove.mutateAsync(category.id), t("deleted"))}
              />
            </CardHeader>
            <CardContent>
              <ItemList
                kind="product"
                category={category.id}
                items={category.products}
                photos
                addLabel={t("products.addProduct", { name })}
              />
            </CardContent>
          </Card>
        );
      })}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t("products.addCategory")}</CardTitle>
        </CardHeader>
        <CardContent>
          <AddNamesForm
            idPrefix="add-category"
            label={t("products.addCategory")}
            busy={busy}
            onAdd={(names) => run(() => create.mutateAsync(names), t("added"))}
          />
        </CardContent>
      </Card>

      {editing && (
        <EditDialog
          title={t("row.edit", { name: localName(editing, locale) })}
          initial={{ ...editing, fit: "cover", white_background: false }}
          withPhotoOptions={false}
          busy={busy}
          onSave={(input) => run(() => update.mutateAsync({ id: editing.id, ...input }))}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
