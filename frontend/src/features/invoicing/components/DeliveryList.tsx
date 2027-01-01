"use client";

import { useTranslations } from "next-intl";
import { parseAsInteger, parseAsString, parseAsStringLiteral, useQueryStates } from "nuqs";

import DateInput from "@/components/forms/DateInput";
import PageHeader from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { isFilterDate } from "@/lib/dates";

import { ORDER_STATUSES, type OrderStatus } from "../types";

import { DeliveryTable } from "./DeliveryReminders";

const OPEN = "open";

/** Every promised delivery, filtered by delivery date and order status. */
export default function DeliveryList() {
  const t = useTranslations("invoicing.deliveries");
  const tStatus = useTranslations("invoicing.orderStatus");
  const [filters, setFilters] = useQueryStates({
    page: parseAsInteger.withDefault(1),
    from: parseAsString.withDefault(""),
    to: parseAsString.withDefault(""),
    status: parseAsStringLiteral(ORDER_STATUSES),
  });
  const windowed = !filters.from && !filters.to;

  return (
    <>
      <PageHeader title={t("title")} description={t("pageDescription")} />

      <Card className="gap-0 overflow-hidden py-0">
        <div className="flex flex-wrap items-end gap-3 border-b p-4">
          <div className="grid gap-1.5">
            <Label htmlFor="delivery-from">{t("from")}</Label>
            <DateInput
              id="delivery-from"
              className="w-40"
              value={filters.from}
              onChange={(v) => isFilterDate(v) && void setFilters({ from: v, page: 1 })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="delivery-to">{t("to")}</Label>
            <DateInput
              id="delivery-to"
              className="w-40"
              value={filters.to}
              onChange={(v) => isFilterDate(v) && void setFilters({ to: v, page: 1 })}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="delivery-status">{t("orderStatus")}</Label>
            <Select
              value={filters.status ?? OPEN}
              onValueChange={(v) =>
                void setFilters({ status: v === OPEN ? null : (v as OrderStatus), page: 1 })
              }
            >
              <SelectTrigger id="delivery-status" className="w-48">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={OPEN}>{t("notDelivered")}</SelectItem>
                {ORDER_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {tStatus(s)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {!windowed && (
            <Button
              variant="outline"
              onClick={() => void setFilters({ from: "", to: "", page: 1 })}
            >
              {t("nextThreeDays")}
            </Button>
          )}
        </div>
        {windowed && (
          <p className="text-muted-foreground border-b px-4 py-2 text-sm">{t("windowHint")}</p>
        )}

        <DeliveryTable
          filters={{
            page: filters.page,
            date_from: filters.from,
            date_to: filters.to,
            order_status: filters.status ?? undefined,
          }}
          onPageChange={(page) => void setFilters({ page })}
        />
      </Card>
    </>
  );
}
