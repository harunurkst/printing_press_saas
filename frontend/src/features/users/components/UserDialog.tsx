"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import { useServerErrors } from "@/hooks/useServerErrors";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useRoleName } from "@/features/rbac/hooks/useRoleName";

import { useRoles, useSaveUser } from "../hooks/queries";
import type { StaffUser } from "../types";

function makeSchema(isEdit: boolean) {
  return z.object({
    username: z.string().trim().min(1, { error: "validation.required" }).max(150),
    first_name: z.string().trim().max(150),
    last_name: z.string().trim().max(150),
    role: z.string().min(1, { error: "validation.required" }),
    // New users need a password; on edit an empty password means "keep the current one".
    password: isEdit
      ? z.string().refine((v) => v === "" || v.length >= 8, { error: "validation.passwordLength" })
      : z.string().min(8, { error: "validation.passwordLength" }),
  });
}
type Values = z.infer<ReturnType<typeof makeSchema>>;
const FIELDS = ["username", "first_name", "last_name", "role", "password"];

export default function UserDialog({
  user,
  open,
  onOpenChange,
}: {
  /** null = new user */
  user: StaffUser | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("users");
  const roleName = useRoleName();
  const roles = useRoles().data ?? [];
  const staffRole = roles.find((r) => r.key === "staff");
  const isEdit = user !== null;
  const mutation = useSaveUser();
  const { control, register, handleSubmit, setError, formState } = useForm<Values>({
    resolver: zodResolver(makeSchema(isEdit)),
    values: {
      username: user?.username ?? "",
      first_name: user?.first_name ?? "",
      last_name: user?.last_name ?? "",
      role: String(user?.role ?? staffRole?.id ?? ""),
      password: "",
    },
  });
  const serverErrors = useServerErrors(setError, FIELDS);

  async function onSubmit({ password, role, ...rest }: Values) {
    const values = { ...rest, role: Number(role) };
    serverErrors.clear();
    try {
      await mutation.mutateAsync({
        id: user?.id,
        input: password ? { ...values, password } : values,
      });
      toast.success(t("saved"));
      onOpenChange(false);
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate>
          <DialogHeader>
            <DialogTitle>
              {isEdit ? t("editTitle", { username: user.username }) : t("newTitle")}
            </DialogTitle>
            <DialogDescription>{t("dialogHint")}</DialogDescription>
          </DialogHeader>
          <FieldGroup className="my-4">
            <FormAlert messages={serverErrors.messages} />
            <Field data-invalid={!!formState.errors.username}>
              <FieldLabel htmlFor="u-username">{t("username")}</FieldLabel>
              <Input id="u-username" {...register("username")} autoComplete="off" />
              <FieldErrorText message={formState.errors.username?.message} />
            </Field>
            <div className="grid grid-cols-2 gap-4">
              <Field>
                <FieldLabel htmlFor="u-first">{t("firstName")}</FieldLabel>
                <Input id="u-first" {...register("first_name")} />
              </Field>
              <Field>
                <FieldLabel htmlFor="u-last">{t("lastName")}</FieldLabel>
                <Input id="u-last" {...register("last_name")} />
              </Field>
            </div>
            <Field data-invalid={!!formState.errors.role}>
              <FieldLabel htmlFor="u-role">{t("role")}</FieldLabel>
              <Controller
                control={control}
                name="role"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="u-role" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {roles.map((r) => (
                        <SelectItem key={r.id} value={String(r.id)}>
                          {roleName(r)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              <FieldErrorText message={formState.errors.role?.message} />
            </Field>
            <Field data-invalid={!!formState.errors.password}>
              <FieldLabel htmlFor="u-password">{t(isEdit ? "newPassword" : "password")}</FieldLabel>
              <Input
                id="u-password"
                type="password"
                autoComplete="new-password"
                {...register("password")}
              />
              {isEdit && <FieldDescription>{t("passwordKeep")}</FieldDescription>}
              <FieldErrorText message={formState.errors.password?.message} />
            </Field>
          </FieldGroup>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {t("cancel")}
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting && <Loader2 className="animate-spin" />}
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
