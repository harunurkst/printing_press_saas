"use client";

import { ExternalLink, TriangleAlert } from "lucide-react";
import { useTranslations } from "next-intl";

import ErrorState from "@/components/feedback/ErrorState";
import TableSkeleton from "@/components/feedback/TableSkeleton";
import PageHeader from "@/components/layout/PageHeader";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Link } from "@/i18n/navigation";

import { useWebsite } from "../hooks/queries";

import ContactsTab from "./ContactsTab";
import ItemList from "./ItemList";
import ProductsTab from "./ProductsTab";
import TextsTab from "./TextsTab";

const TABS = ["contacts", "texts", "hero", "products", "services", "machines"] as const;

/** The dashboard screen where a press changes its public website. */
export default function WebsiteEditor() {
  const t = useTranslations("website");
  const query = useWebsite();
  const site = query.data;

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button variant="outline" asChild>
            <Link href="/" target="_blank">
              <ExternalLink />
              {t("open")}
            </Link>
          </Button>
        }
      />
      {query.isPending && <TableSkeleton rows={6} />}
      {query.error && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
      {site && (
        <>
          {!site.is_public && (
            <Alert className="mb-4">
              <TriangleAlert />
              <AlertTitle>{t("notPublic")}</AlertTitle>
              <AlertDescription>{t("notPublicHint")}</AlertDescription>
            </Alert>
          )}
          <Tabs defaultValue="contacts">
            <TabsList className="mb-4 h-auto flex-wrap">
              {TABS.map((tab) => (
                <TabsTrigger key={tab} value={tab}>
                  {t(`tabs.${tab}`)}
                </TabsTrigger>
              ))}
            </TabsList>
            <TabsContent value="contacts">
              <ContactsTab site={site} />
            </TabsContent>
            <TabsContent value="texts">
              <TextsTab texts={site.texts} />
            </TabsContent>
            <TabsContent value="hero">
              <ListCard title={t("tabs.hero")} description={t("hero.hint")}>
                <ItemList kind="hero" items={site.hero} photos addLabel={t("hero.add")} />
              </ListCard>
            </TabsContent>
            <TabsContent value="products">
              <ProductsTab categories={site.categories} />
            </TabsContent>
            <TabsContent value="services" className="grid gap-4 lg:grid-cols-2">
              <ListCard title={t("services.printing")} description={t("services.hint")}>
                <ItemList
                  kind="printing"
                  items={site.printing}
                  photos={false}
                  addLabel={t("services.addPrinting")}
                />
              </ListCard>
              <ListCard title={t("services.finishing")} description={t("services.hint")}>
                <ItemList
                  kind="finishing"
                  items={site.finishing}
                  photos={false}
                  addLabel={t("services.addFinishing")}
                />
              </ListCard>
            </TabsContent>
            <TabsContent value="machines">
              <ListCard title={t("tabs.machines")} description={t("machines.hint")}>
                <ItemList
                  kind="machine"
                  items={site.machines}
                  photos
                  addLabel={t("machines.add")}
                />
              </ListCard>
            </TabsContent>
          </Tabs>
        </>
      )}
    </>
  );
}

function ListCard({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="max-w-4xl">
      <CardHeader>
        <CardTitle className="text-base">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
