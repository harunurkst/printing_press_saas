"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import Money from "@/components/common/Money";
import FormAlert from "@/components/forms/FormAlert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useDateFormat } from "@/lib/dates";

import { useVoidEntry } from "../hooks/queries";
import type { Entry, EntryKind } from "../types";

export default function VoidEntryDialog({
  kind,
  entry,
  onClose,
}: {
  kind: EntryKind;
  entry: Entry;
  onClose: () => void;
}) {
  const { formatDate } = useDateFormat();
  const t = useTranslations("finance.void");
  const mutation = useVoidEntry(kind);
  const [reason, setReason] = useState("");

  function confirm() {
    mutation.mutate(
      { id: entry.id, reason: reason.trim() },
      {
        onSuccess: () => {
          toast.success(t("success"));
          onClose();
        },
      },
    );
  }

  // Mounted only while open (EntryList), so each entry starts with an empty reason.
  return (
    <AlertDialog open onOpenChange={(open) => !open && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{t("title")}</AlertDialogTitle>
          <AlertDialogDescription>
            {entry.category.name} · {formatDate(entry.date)} ·{" "}
            <Money value={entry.amount} className="text-foreground font-semibold" />
            <br />
            {t("description")}
          </AlertDialogDescription>
        </AlertDialogHeader>
        {mutation.error && <FormAlert error={mutation.error} />}
        <Field>
          <FieldLabel htmlFor="void-reason">{t("reason")}</FieldLabel>
          <Input
            id="void-reason"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            autoFocus
          />
        </Field>
        <AlertDialogFooter>
          <AlertDialogCancel>{t("keep")}</AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={!reason.trim() || mutation.isPending}
            onClick={confirm}
          >
            {mutation.isPending && <Loader2 className="animate-spin" />}
            {t("confirm")}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
