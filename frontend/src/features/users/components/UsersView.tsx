"use client";

import { Pencil, UserPlus, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

import Pager from "@/components/common/Pager";
import EmptyState from "@/components/feedback/EmptyState";
import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Badge } from "@/components/ui/badge";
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
import { useErrorText } from "@/hooks/useErrorText";

import { useSaveUser, useUsers } from "../hooks/queries";
import type { StaffUser } from "../types";

import UserDialog from "./UserDialog";

export default function UsersView() {
  const t = useTranslations("users");
  const tRole = useTranslations("dashboard.roles");
  const errorText = useErrorText();
  const me = useSession();
  const [page, setPage] = useState(1);
  const query = useUsers(page);
  const save = useSaveUser();
  const [dialog, setDialog] = useState<{ user: StaffUser | null } | null>(null);

  async function toggleActive(user: StaffUser) {
    try {
      await save.mutateAsync({ id: user.id, input: { is_active: !user.is_active } });
      toast.success(t(user.is_active ? "deactivated" : "activated", { username: user.username }));
    } catch (error) {
      toast.error(errorText(error));
    }
  }

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setDialog({ user: null })}>
            <UserPlus />
            {t("new")}
          </Button>
        }
      />
      <Card className="gap-0 overflow-hidden py-0">
        {query.isPending && <TableSkeleton />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data?.results.length === 0 && <EmptyState icon={Users} title={t("empty")} />}
        {query.data && query.data.results.length > 0 && (
          <>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("username")}</TableHead>
                  <TableHead>{t("name")}</TableHead>
                  <TableHead>{t("role")}</TableHead>
                  <TableHead>{t("status")}</TableHead>
                  <TableHead className="w-48">
                    <span className="sr-only">{t("actions")}</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {query.data.results.map((u) => {
                  const isMe = u.id === me.id;
                  return (
                    <TableRow
                      key={u.id}
                      className={u.is_active ? undefined : "text-muted-foreground"}
                    >
                      <TableCell className="font-medium">
                        {u.username}
                        {isMe && (
                          <Badge variant="secondary" className="ml-2">
                            {t("you")}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>{[u.first_name, u.last_name].filter(Boolean).join(" ")}</TableCell>
                      <TableCell>{tRole(u.role)}</TableCell>
                      <TableCell>
                        <Badge variant={u.is_active ? "secondary" : "outline"}>
                          {t(u.is_active ? "active" : "inactive")}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          onClick={() => setDialog({ user: u })}
                          aria-label={t("editTitle", { username: u.username })}
                        >
                          <Pencil />
                        </Button>
                        {/* The API refuses self-deactivation too; hiding it avoids a dead button. */}
                        {!isMe && (
                          <Button
                            variant="ghost"
                            size="sm"
                            disabled={save.isPending}
                            onClick={() => void toggleActive(u)}
                          >
                            {t(u.is_active ? "deactivate" : "activate")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <Pager page={page} count={query.data.count} onPageChange={setPage} />
          </>
        )}
      </Card>
      {dialog && (
        <UserDialog user={dialog.user} open onOpenChange={(open) => !open && setDialog(null)} />
      )}
    </>
  );
}
