"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Printer } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { Controller, useForm } from "react-hook-form";

import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useLogin } from "@/features/auth/hooks/useLogin";
import { loginSchema, type LoginInput } from "@/features/auth/schemas/authSchema";
import { SITE_NAME } from "@/lib/constants";
import type { AppError } from "@/types/api";

function getErrorKey(error: AppError | null): string | null {
  if (!error) return null;
  if (error.code === "VALIDATION_ERROR") return "invalidCredentials";
  if (error.code === "NETWORK_ERROR" || error.code === "TIMEOUT") return "networkError";
  if (error.code === "RATE_LIMITED") return "rateLimited";
  return "genericError";
}

export default function LoginForm() {
  const t = useTranslations("auth");
  const next = useSearchParams().get("next");
  const { mutate, isPending, error } = useLogin(next);

  const { control, handleSubmit } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { username: "", password: "" },
  });

  const errorKey = getErrorKey(error);

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <span className="bg-primary text-primary-foreground mb-2 flex size-10 items-center justify-center rounded-xl">
          <Printer className="size-5" />
        </span>
        <CardTitle className="font-heading text-2xl">{SITE_NAME}</CardTitle>
        <CardDescription>{t("login.description")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={(e) => void handleSubmit((values) => mutate(values))(e)} noValidate>
          <FieldGroup>
            {errorKey && (
              <Alert variant="destructive">
                <AlertDescription>{t(`errors.${errorKey}`)}</AlertDescription>
              </Alert>
            )}

            <Controller
              name="username"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="username">{t("login.username")}</FieldLabel>
                  <Input
                    {...field}
                    id="username"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoFocus
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.error?.message && (
                    <FieldError>{t(fieldState.error.message)}</FieldError>
                  )}
                </Field>
              )}
            />

            <Controller
              name="password"
              control={control}
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor="password">{t("login.password")}</FieldLabel>
                  <Input
                    {...field}
                    id="password"
                    type="password"
                    autoComplete="current-password"
                    aria-invalid={fieldState.invalid}
                  />
                  {fieldState.error?.message && (
                    <FieldError>{t(fieldState.error.message)}</FieldError>
                  )}
                </Field>
              )}
            />

            <Button type="submit" className="w-full" disabled={isPending}>
              {isPending && <Loader2 className="animate-spin" />}
              {isPending ? t("login.submitting") : t("login.submit")}
            </Button>
          </FieldGroup>
        </form>
      </CardContent>
    </Card>
  );
}
