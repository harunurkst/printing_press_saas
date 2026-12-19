"use client";

import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import FormAlert from "@/components/forms/FormAlert";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useSession } from "@/features/auth/components/SessionContext";
import { useRoleName } from "@/features/rbac/hooks/useRoleName";
import { useServerErrors } from "@/hooks/useServerErrors";
import { PERMISSIONS, type Permission } from "@/lib/rbac/permissions";

import { useSaveRole } from "../hooks/queries";
import type { Role } from "../types";

export default function RoleDialog({
  role,
  open,
  onOpenChange,
}: {
  /** null = new role */
  role: Role | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("users.roles");
  const roleName = useRoleName();
  const me = useSession();
  const mutation = useSaveRole();
  const serverErrors = useServerErrors();
  const shownName = role ? roleName(role) : "";
  const [name, setName] = useState(shownName);
  const [chosen, setChosen] = useState(new Set<Permission>(role?.permissions));

  function toggle(permission: Permission, on: boolean) {
    const next = new Set(chosen);
    if (on) next.add(permission);
    else next.delete(permission);
    setChosen(next);
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    serverErrors.clear();
    try {
      await mutation.mutateAsync({
        id: role?.id,
        // An untouched translated name is sent as stored, so it stays translated.
        input: {
          name: role && name === shownName ? role.name : name,
          permissions: [...chosen],
        },
      });
      toast.success(t("saved"));
      onOpenChange(false);
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={(e) => void onSubmit(e)} className="space-y-4" noValidate>
          <DialogHeader>
            <DialogTitle>{role ? t("editTitle", { name: shownName }) : t("new")}</DialogTitle>
            <DialogDescription>{t("dialogHint")}</DialogDescription>
          </DialogHeader>
          <FormAlert messages={serverErrors.messages} />
          <div className="grid gap-1.5">
            <Label htmlFor="role-name">{t("name")}</Label>
            <Input
              id="role-name"
              value={name}
              maxLength={50}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <fieldset className="grid gap-3 sm:grid-cols-2">
            <legend className="mb-2 text-sm font-medium">{t("can")}</legend>
            {Object.values(PERMISSIONS).map((p) => {
              const id = `perm-${p}`;
              return (
                <div key={p} className="flex items-center gap-2">
                  <Checkbox
                    id={id}
                    checked={chosen.has(p)}
                    // Nobody can hand out what they don't have themselves.
                    disabled={!me.permissions.has(p)}
                    onCheckedChange={(v) => toggle(p, v === true)}
                  />
                  <Label htmlFor={id} className="font-normal">
                    {t(`permissions.${p.replace(".", "_")}`)}
                  </Label>
                </div>
              );
            })}
          </fieldset>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={mutation.isPending || !name.trim()}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
