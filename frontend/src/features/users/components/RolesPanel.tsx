"use client";

import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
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
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useSession } from "@/features/auth/components/SessionContext";
import { useRoleName } from "@/features/rbac/hooks/useRoleName";
import { useErrorText } from "@/hooks/useErrorText";
import { PERMISSIONS } from "@/lib/rbac/permissions";

import { useDeleteRole, useRoles } from "../hooks/queries";
import type { Role } from "../types";

import RoleDialog from "./RoleDialog";

/** The press's roles. The owner role and your own role are fixed (the API refuses too). */
export default function RolesPanel() {
  const t = useTranslations("users.roles");
  const roleName = useRoleName();
  const errorText = useErrorText();
  const me = useSession();
  const query = useRoles();
  const remove = useDeleteRole();
  const [dialog, setDialog] = useState<{ role: Role | null } | null>(null);
  const [deleting, setDeleting] = useState<Role | null>(null);

  async function confirmDelete(role: Role) {
    try {
      await remove.mutateAsync(role.id);
      toast.success(t("deleted", { name: roleName(role) }));
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <p className="text-muted-foreground text-sm">{t("description")}</p>
        <Button onClick={() => setDialog({ role: null })}>
          <Plus />
          {t("new")}
        </Button>
      </div>
      {query.isPending && <TableSkeleton />}
      {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {query.data && (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("name")}</TableHead>
              <TableHead>{t("can")}</TableHead>
              <TableHead className="text-right">{t("users")}</TableHead>
              <TableHead className="w-28">
                <span className="sr-only">{t("actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {query.data.map((role) => (
              <TableRow key={role.id}>
                <TableCell className="font-medium">{roleName(role)}</TableCell>
                <TableCell className="text-muted-foreground text-sm whitespace-normal">
                  {role.is_owner
                    ? t("everything")
                    : Object.values(PERMISSIONS)
                        .filter((p) => role.permissions.includes(p))
                        .map((p) => t(`permissions.${p.replace(".", "_")}`))
                        .join(", ") || t("nothing")}
                </TableCell>
                <TableCell className="text-right tabular-nums">{role.user_count}</TableCell>
                <TableCell className="text-right">
                  {!role.is_owner && role.id !== me.role.id && (
                    <>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setDialog({ role })}
                        aria-label={t("editTitle", { name: roleName(role) })}
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="text-destructive"
                        onClick={() => setDeleting(role)}
                        aria-label={t("deleteTitle", { name: roleName(role) })}
                      >
                        <Trash2 />
                      </Button>
                    </>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {dialog && (
        <RoleDialog role={dialog.role} open onOpenChange={(open) => !open && setDialog(null)} />
      )}
      {deleting && (
        <AlertDialog open onOpenChange={(open) => !open && setDeleting(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("deleteTitle", { name: roleName(deleting) })}</AlertDialogTitle>
              <AlertDialogDescription>{t("deleteHint")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={() => void confirmDelete(deleting)}>
                {t("delete")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </Card>
  );
}
