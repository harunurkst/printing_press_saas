"use client";

import { useTranslations } from "next-intl";

import PageHeader from "@/components/layout/PageHeader";
import { useSaveCategory, useCategories } from "@/features/finance/hooks/queries";
import type { EntryKind } from "@/features/finance/types";
import { useSaveSection, useSections } from "@/features/invoicing/hooks/queries";
import Can from "@/features/rbac/components/Can";
import { PERMISSIONS } from "@/lib/rbac/permissions";

import BackupEmailCard from "./BackupEmailCard";
import NameListEditor from "./NameListEditor";
import PressDetailsCard from "./PressDetailsCard";

function CategoriesEditor({ kind }: { kind: EntryKind }) {
  const t = useTranslations("settings");
  const query = useCategories(kind);
  const save = useSaveCategory(kind);
  return (
    <NameListEditor
      title={t(`${kind}Categories.title`)}
      description={t(`${kind}Categories.description`)}
      items={query.data}
      isPending={query.isPending}
      error={query.error}
      onRetry={() => void query.refetch()}
      save={save.mutateAsync}
    />
  );
}

export default function SettingsView() {
  const t = useTranslations("settings");
  const sections = useSections();
  const saveSection = useSaveSection();

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="grid gap-4 xl:grid-cols-3">
        <NameListEditor
          title={t("sections.title")}
          description={t("sections.description")}
          items={sections.data}
          isPending={sections.isPending}
          error={sections.error}
          onRetry={() => void sections.refetch()}
          save={saveSection.mutateAsync}
        />
        <CategoriesEditor kind="expense" />
        <CategoriesEditor kind="income" />
      </div>
      <div className="mt-4 max-w-4xl space-y-4">
        <PressDetailsCard />
        <Can permission={PERMISSIONS.DATA_EXPORT}>
          <BackupEmailCard />
        </Can>
      </div>
    </>
  );
}
