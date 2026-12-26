"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import DateInput from "@/components/forms/DateInput";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { useRouter } from "@/i18n/navigation";
import { isIsoDate, lastDays, monthRange, todayInDhaka } from "@/lib/dates";

import { memoCopiesHref } from "../links";

/** Pick the dates whose memos to save as one PDF: a day, a week, a month or any range. */
export default function DownloadMemosDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("invoicing.download");
  const router = useRouter();
  const today = todayInDhaka();
  const [range, setRange] = useState({ from: today, to: today });
  const ready = isIsoDate(range.from) && isIsoDate(range.to) && range.from <= range.to;
  const presets = [
    { key: "today", range: { from: today, to: today } },
    { key: "week", range: lastDays(today, 7) },
    { key: "month", range: monthRange(today) },
  ] as const;

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (ready) router.push(memoCopiesHref(range.from, range.to));
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <div className="my-4 space-y-4">
            <div className="flex flex-wrap gap-2">
              {presets.map((preset) => {
                const chosen = preset.range.from === range.from && preset.range.to === range.to;
                return (
                  <Button
                    key={preset.key}
                    type="button"
                    variant={chosen ? "default" : "outline"}
                    aria-pressed={chosen}
                    onClick={() => setRange(preset.range)}
                  >
                    {t(`presets.${preset.key}`)}
                  </Button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="download-from">{t("from")}</Label>
                <DateInput
                  id="download-from"
                  className="w-40"
                  max={today}
                  value={range.from}
                  onChange={(from) => setRange((r) => ({ ...r, from }))}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="download-to">{t("to")}</Label>
                <DateInput
                  id="download-to"
                  className="w-40"
                  value={range.to}
                  onChange={(to) => setRange((r) => ({ ...r, to }))}
                />
              </div>
            </div>
            {!ready && (
              <p role="alert" className="text-error text-sm">
                {t("badRange")}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={!ready}>
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
