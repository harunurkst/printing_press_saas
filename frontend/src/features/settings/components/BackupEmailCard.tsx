"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MailCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";

import ErrorState from "@/components/feedback/ErrorState";
import FieldErrorText from "@/components/forms/FieldErrorText";
import FormAlert from "@/components/forms/FormAlert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { useServerErrors } from "@/hooks/useServerErrors";
import { TONE } from "@/lib/statusStyles";

import {
  useBackupEmail,
  useConfirmBackupEmail,
  useSetBackupEmail,
  useSetBackupEmailEnabled,
  useSetBackupEmailFrequency,
} from "../hooks/useBackupEmail";
import type { BackupEmail, BackupFrequency } from "../services/backupEmailService";

const FREQUENCIES: readonly BackupFrequency[] = ["daily", "weekly"];

function isFrequency(value: string): value is BackupFrequency {
  return (FREQUENCIES as readonly string[]).includes(value);
}

/** Daily or weekly: each email holds only its own day or week, so nothing is sent twice. */
function FrequencyField({ saved }: { saved: BackupFrequency }) {
  const t = useTranslations("settings.backup");
  const mutation = useSetBackupEmailFrequency();
  const serverErrors = useServerErrors();

  async function choose(value: string) {
    if (!isFrequency(value) || value === saved) return;
    serverErrors.clear();
    try {
      await mutation.mutateAsync(value);
      toast.success(t("frequencySaved", { choice: t(value) }));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <Field>
      <FormAlert messages={serverErrors.messages} />
      <FieldLabel htmlFor="backup-frequency">{t("frequency")}</FieldLabel>
      <Select value={saved} onValueChange={(v) => void choose(v)} disabled={mutation.isPending}>
        <SelectTrigger id="backup-frequency" className="w-48">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {FREQUENCIES.map((f) => (
            <SelectItem key={f} value={f}>
              {t(f)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <FieldDescription>{t(saved === "weekly" ? "weeklyHint" : "dailyHint")}</FieldDescription>
    </Field>
  );
}

const schema = z.object({
  email: z.union([z.literal(""), z.email()], { error: "validation.email" }),
});
type Values = z.infer<typeof schema>;

/** The code mailed to a new address, typed in to prove the owner can read that inbox. */
function CodeForm({ email }: { email: string }) {
  const t = useTranslations("settings.backup");
  const confirm = useConfirmBackupEmail();
  const resend = useSetBackupEmail();
  const serverErrors = useServerErrors();
  const [code, setCode] = useState("");

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    serverErrors.clear();
    try {
      await confirm.mutateAsync(code);
      toast.success(t("confirmed"));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  async function sendAgain() {
    serverErrors.clear();
    try {
      await resend.mutateAsync(email);
      toast.success(t("codeSent", { email }));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} noValidate className="space-y-3 border-t pt-4">
      <FormAlert messages={serverErrors.messages} />
      <Field>
        <FieldLabel htmlFor="backup-code">{t("code")}</FieldLabel>
        <Input
          id="backup-code"
          className="w-40 tabular-nums"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          value={code}
          onChange={(e) => setCode(e.target.value)}
        />
        <FieldDescription>{t("codeHint", { email })}</FieldDescription>
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={confirm.isPending || code.trim().length < 6}>
          {confirm.isPending && <Loader2 className="animate-spin" />}
          {t("confirm")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          disabled={resend.isPending}
          onClick={() => void sendAgain()}
        >
          {t("resend")}
        </Button>
      </div>
    </form>
  );
}

function BackupEmailForm({ saved }: { saved: BackupEmail }) {
  const t = useTranslations("settings.backup");
  const mutation = useSetBackupEmail();
  const toggle = useSetBackupEmailEnabled();
  const { register, handleSubmit, setError, reset, formState } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { email: saved.email },
  });
  const serverErrors = useServerErrors(setError, ["email"]);
  const waiting = saved.email !== "" && !saved.confirmed;

  async function switchTo(enabled: boolean) {
    serverErrors.clear();
    try {
      await toggle.mutateAsync(enabled);
      toast.success(t(enabled ? "turnedOn" : "turnedOff"));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  async function onSubmit({ email }: Values) {
    serverErrors.clear();
    try {
      const result = await mutation.mutateAsync(email.trim());
      reset({ email: result.email });
      if (!result.email) toast.success(t("stopped"));
      else if (!result.confirmed) toast.success(t("codeSent", { email: result.email }));
    } catch (error) {
      serverErrors.show(error);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {saved.confirmed ? (
          <>
            <Badge className={saved.enabled ? TONE.success : TONE.neutral}>
              {saved.enabled ? t("on") : t("off")}
            </Badge>
            <span>{t(saved.enabled ? "sendingTo" : "paused", { email: saved.email })}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={toggle.isPending}
              onClick={() => void switchTo(!saved.enabled)}
            >
              {toggle.isPending && <Loader2 className="animate-spin" />}
              {saved.enabled ? t("turnOff") : t("turnOn")}
            </Button>
          </>
        ) : (
          <>
            <Badge className={waiting ? TONE.warning : TONE.neutral}>
              {waiting ? t("waiting") : t("off")}
            </Badge>
            <span>{t("offHint")}</span>
          </>
        )}
      </div>
      {saved.confirmed && <FrequencyField saved={saved.frequency} />}
      <form onSubmit={(e) => void handleSubmit(onSubmit)(e)} noValidate className="space-y-3">
        <FormAlert messages={serverErrors.messages} />
        <Field data-invalid={!!formState.errors.email}>
          <FieldLabel htmlFor="backup-email">{t("email")}</FieldLabel>
          <Input
            id="backup-email"
            type="email"
            autoComplete="email"
            className="max-w-sm"
            {...register("email")}
            aria-invalid={!!formState.errors.email}
          />
          <FieldDescription>{t("emailHint")}</FieldDescription>
          <FieldErrorText message={formState.errors.email?.message} />
        </Field>
        <Button type="submit" disabled={!formState.isDirty || formState.isSubmitting}>
          {formState.isSubmitting && <Loader2 className="animate-spin" />}
          {t("save")}
        </Button>
      </form>
      {waiting && <CodeForm key={saved.email} email={saved.email} />}
    </div>
  );
}

/** Where the press's own data is emailed, daily or weekly, so a copy exists outside the server. */
export default function BackupEmailCard() {
  const t = useTranslations("settings.backup");
  const query = useBackupEmail();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <MailCheck className="size-4" />
          {t("title")}
        </CardTitle>
        <CardDescription>{t("description")}</CardDescription>
      </CardHeader>
      <CardContent>
        {query.isPending && <Skeleton className="h-24" />}
        {query.isError && <ErrorState error={query.error} onRetry={() => void query.refetch()} />}
        {query.data && <BackupEmailForm saved={query.data} />}
      </CardContent>
    </Card>
  );
}
