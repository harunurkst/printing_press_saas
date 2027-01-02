"use client";

import { ArrowDown, ArrowUp, Eye, EyeOff, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";

import type { Direction } from "../types";

/** Move, edit, show/hide and delete buttons of one row, each named for screen readers. */
export default function RowActions({
  name,
  isFirst,
  isLast,
  isActive,
  busy,
  onMove,
  onEdit,
  onToggle,
  onDelete,
}: {
  name: string;
  isFirst: boolean;
  isLast: boolean;
  isActive: boolean;
  busy: boolean;
  onMove: (direction: Direction) => void;
  onEdit: () => void;
  onToggle: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("website.row");
  const [confirming, setConfirming] = useState(false);

  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1">
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={busy || isFirst}
        onClick={() => onMove("up")}
        aria-label={t("up", { name })}
        title={t("up", { name })}
      >
        <ArrowUp />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={busy || isLast}
        onClick={() => onMove("down")}
        aria-label={t("down", { name })}
        title={t("down", { name })}
      >
        <ArrowDown />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={busy}
        onClick={onEdit}
        aria-label={t("edit", { name })}
        title={t("edit", { name })}
      >
        <Pencil />
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={busy}
        onClick={onToggle}
        aria-label={isActive ? t("hide", { name }) : t("show", { name })}
        title={isActive ? t("hide", { name }) : t("show", { name })}
      >
        {isActive ? <EyeOff /> : <Eye />}
      </Button>
      <Button
        variant="ghost"
        size="icon-sm"
        disabled={busy}
        onClick={() => setConfirming(true)}
        aria-label={t("delete", { name })}
        title={t("delete", { name })}
      >
        <Trash2 />
      </Button>

      {confirming && (
        <AlertDialog open onOpenChange={(open) => !open && setConfirming(false)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("deleteTitle", { name })}</AlertDialogTitle>
              <AlertDialogDescription>{t("deleteHint")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={onDelete}>{t("confirmDelete")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
