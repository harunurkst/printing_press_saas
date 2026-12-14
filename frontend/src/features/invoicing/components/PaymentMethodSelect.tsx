"use client";

import { useTranslations } from "next-intl";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { PAYMENT_METHODS, type PaymentMethod } from "../types";

export default function PaymentMethodSelect({
  id,
  value,
  onChange,
}: {
  id?: string;
  value: PaymentMethod;
  onChange: (value: PaymentMethod) => void;
}) {
  const t = useTranslations("invoicing.paymentMethod");
  return (
    <Select value={value} onValueChange={(v) => onChange(v as PaymentMethod)}>
      <SelectTrigger id={id} className="w-full">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {PAYMENT_METHODS.map((m) => (
          <SelectItem key={m} value={m}>
            {t(m)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
