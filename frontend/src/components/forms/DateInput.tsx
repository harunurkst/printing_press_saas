"use client";

import { CalendarDays } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type Ref } from "react";
import { Controller, type Control, type FieldPath, type FieldValues } from "react-hook-form";

import { Input } from "@/components/ui/input";
import { formatDate, isIsoDate, parseDate } from "@/lib/dates";
import { cn } from "@/lib/utils";

type Props = {
  /** "YYYY-MM-DD", "" when empty, or the raw text while it isn't a date yet. */
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  ref?: Ref<HTMLInputElement>;
  id?: string;
  /** Limits offered by the calendar; the server checks what is typed. */
  min?: string;
  max?: string;
  autoFocus?: boolean;
  className?: string;
  "aria-invalid"?: boolean;
};

const toText = (value: string) => (isIsoDate(value) ? formatDate(value) : value);

/**
 * A date typed and shown as DD/MM/YYYY on every computer (the browser's own date input follows
 * the computer's language), with its calendar behind the icon.
 */
export default function DateInput({
  value,
  onChange,
  onBlur,
  min,
  max,
  className,
  "aria-invalid": invalid,
  ...props
}: Props) {
  const t = useTranslations("common");
  const [text, setText] = useState(() => toText(value));
  const [seen, setSeen] = useState(value);
  const [left, setLeft] = useState(false);
  if (value !== seen) {
    setSeen(value);
    // Changed from outside (reset, calendar, "previous month"); don't rewrite what is being typed.
    if (value !== parseDate(text)) setText(toText(value));
  }
  const unreadable = left && text.trim() !== "" && parseDate(text) === null;

  return (
    <div className={cn("relative", className)}>
      <Input
        {...props}
        value={text}
        inputMode="numeric"
        placeholder="DD/MM/YYYY"
        className="pr-9 tabular-nums"
        aria-invalid={invalid || unreadable}
        onChange={(e) => {
          setText(e.target.value);
          setLeft(false);
          const typed = e.target.value.trim();
          onChange(typed === "" ? "" : (parseDate(typed) ?? typed));
        }}
        onBlur={() => {
          const date = parseDate(text);
          if (date) setText(formatDate(date));
          setLeft(true);
          onBlur?.();
        }}
      />
      <CalendarDays
        aria-hidden
        className="text-muted-foreground pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2"
      />
      {/* Invisible, over the icon: a tap or click opens the device's own calendar. */}
      <input
        type="date"
        tabIndex={-1}
        aria-label={t("openCalendar")}
        className="absolute inset-y-0 right-0 w-10 cursor-pointer opacity-0"
        value={isIsoDate(value) ? value : ""}
        min={min}
        max={max}
        onClick={(e) => {
          try {
            e.currentTarget.showPicker();
          } catch {
            // Not supported: the browser's own handling of the tap is all there is.
          }
        }}
        onChange={(e) => {
          setText(toText(e.target.value));
          onChange(e.target.value);
        }}
      />
    </div>
  );
}

/** DateInput bound to a react-hook-form field. */
export function FormDateInput<T extends FieldValues>({
  control,
  name,
  ...props
}: { control: Control<T>; name: FieldPath<T> } & Omit<
  Props,
  "value" | "onChange" | "onBlur" | "ref"
>) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <DateInput
          {...props}
          ref={field.ref}
          value={field.value}
          onChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}
