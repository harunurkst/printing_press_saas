"use client";

import { Check, Loader2, Pencil, Plus, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import FormAlert from "@/components/forms/FormAlert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useServerErrors } from "@/hooks/useServerErrors";

type Item = { id: number; name: string; is_active: boolean };
type SaveInput = { id?: number; name?: string; is_active?: boolean };

/**
 * Add / rename / deactivate a list of named reference rows (sections, finance categories).
 * Rows are deactivated, never deleted: old memos and entries still point at them.
 */
export default function NameListEditor({
  title,
  description,
  items,
  isPending,
  error,
  onRetry,
  save,
}: {
  title: string;
  description: string;
  items: readonly Item[] | undefined;
  isPending: boolean;
  error: { message: string } | null;
  onRetry: () => void;
  save: (input: SaveInput) => Promise<unknown>;
}) {
  const t = useTranslations("settings.list");
  const [newName, setNewName] = useState("");
  const [editing, setEditing] = useState<{ id: number; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  // No form fields here: every server message (e.g. "This category already exists.") is shown.
  const serverErrors = useServerErrors();

  async function run(input: SaveInput, done: () => void) {
    setBusy(true);
    serverErrors.clear();
    try {
      await save(input);
      done();
      toast.success(t("saved"));
    } catch (err) {
      serverErrors.show(err);
    } finally {
      setBusy(false);
    }
  }

  function add(event: FormEvent) {
    event.preventDefault();
    if (newName.trim()) void run({ name: newName.trim() }, () => setNewName(""));
  }

  function rename(event: FormEvent) {
    event.preventDefault();
    if (editing && editing.name.trim()) {
      void run({ id: editing.id, name: editing.name.trim() }, () => setEditing(null));
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <FormAlert messages={serverErrors.messages} />
        <form onSubmit={add} className="flex gap-2">
          <Input
            aria-label={t("newName")}
            placeholder={t("newName")}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            maxLength={100}
            className="max-w-xs"
          />
          <Button type="submit" variant="outline" disabled={busy || !newName.trim()}>
            <Plus />
            {t("add")}
          </Button>
        </form>

        {isPending && <TableSkeleton rows={3} />}
        {error && <ErrorState error={error} onRetry={onRetry} />}
        {items?.length === 0 && <EmptyState title={t("empty")} />}
        {items && items.length > 0 && (
          <ul className="divide-y rounded-lg border">
            {items.map((item) => (
              <li key={item.id} className="flex min-h-12 items-center gap-2 px-3 py-1.5">
                {editing?.id === item.id ? (
                  <form onSubmit={rename} className="flex flex-1 items-center gap-2">
                    <Input
                      aria-label={t("renameOf", { name: item.name })}
                      value={editing.name}
                      onChange={(e) => setEditing({ id: item.id, name: e.target.value })}
                      onKeyDown={(e) => e.key === "Escape" && setEditing(null)}
                      maxLength={100}
                      autoFocus
                      className="h-8 max-w-xs"
                    />
                    <Button type="submit" size="icon-sm" disabled={busy} aria-label={t("saveName")}>
                      {busy ? <Loader2 className="animate-spin" /> : <Check />}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setEditing(null)}
                      aria-label={t("cancel")}
                    >
                      <X />
                    </Button>
                  </form>
                ) : (
                  <>
                    <span className={item.is_active ? "flex-1" : "text-muted-foreground flex-1"}>
                      {item.name}
                    </span>
                    {!item.is_active && <Badge variant="outline">{t("inactive")}</Badge>}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => setEditing({ id: item.id, name: item.name })}
                      aria-label={t("renameOf", { name: item.name })}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() =>
                        void run({ id: item.id, is_active: !item.is_active }, () => undefined)
                      }
                    >
                      {item.is_active ? t("deactivate") : t("activate")}
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
