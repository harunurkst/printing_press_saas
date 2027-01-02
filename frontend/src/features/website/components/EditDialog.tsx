"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import type { ImageFit, ItemUpdate, NamesInput } from "../types";

import NamesFields from "./NamesFields";

type Values = NamesInput & { fit: ImageFit; white_background: boolean };

/** Rename a row; for rows with photos also choose how the photo sits in its tile. */
export default function EditDialog({
  title,
  initial,
  withPhotoOptions,
  busy,
  onSave,
  onClose,
}: {
  title: string;
  initial: Values;
  withPhotoOptions: boolean;
  busy: boolean;
  onSave: (values: ItemUpdate) => Promise<boolean>;
  onClose: () => void;
}) {
  const t = useTranslations("website");
  const [values, setValues] = useState(initial);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!values.name_en.trim()) return;
    const names = { name_en: values.name_en.trim(), name_bn: values.name_bn.trim() };
    const input = withPhotoOptions
      ? { ...names, fit: values.fit, white_background: values.white_background }
      : names;
    if (await onSave(input)) onClose();
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={(e) => void submit(e)} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>{t("names.hint")}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="gap-4">
            <NamesFields
              idPrefix="edit"
              value={values}
              onChange={(names) => setValues({ ...values, ...names })}
              autoFocus
            />
            {withPhotoOptions && (
              <>
                <Field>
                  <FieldLabel htmlFor="edit-fit">{t("photo.fit")}</FieldLabel>
                  <Select
                    value={values.fit}
                    onValueChange={(fit) => setValues({ ...values, fit: fit as ImageFit })}
                  >
                    <SelectTrigger id="edit-fit" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="cover">{t("photo.cover")}</SelectItem>
                      <SelectItem value="contain">{t("photo.contain")}</SelectItem>
                    </SelectContent>
                  </Select>
                </Field>
                <Field orientation="horizontal">
                  <Checkbox
                    id="edit-white"
                    checked={values.white_background}
                    onCheckedChange={(checked) =>
                      setValues({ ...values, white_background: checked === true })
                    }
                  />
                  <FieldLabel htmlFor="edit-white" className="font-normal">
                    {t("photo.white")}
                  </FieldLabel>
                </Field>
              </>
            )}
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={busy || !values.name_en.trim()}>
              {busy && <Loader2 className="animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
