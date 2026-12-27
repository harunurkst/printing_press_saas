"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import * as api from "../services/backupEmailService";

const BACKUP_EMAIL_KEY = ["settings", "backup-email"] as const;

export function useBackupEmail() {
  return useQuery({ queryKey: BACKUP_EMAIL_KEY, queryFn: api.getBackupEmail });
}

// Every write answers with the new state, so it is stored without another request.
function useStoreBackupEmail() {
  const queryClient = useQueryClient();
  return (saved: api.BackupEmail) => queryClient.setQueryData(BACKUP_EMAIL_KEY, saved);
}

export function useSetBackupEmail() {
  return useMutation({ mutationFn: api.setBackupEmail, onSuccess: useStoreBackupEmail() });
}

export function useConfirmBackupEmail() {
  return useMutation({ mutationFn: api.confirmBackupEmail, onSuccess: useStoreBackupEmail() });
}

export function useSetBackupEmailEnabled() {
  return useMutation({ mutationFn: api.setBackupEmailEnabled, onSuccess: useStoreBackupEmail() });
}

export function useSetBackupEmailFrequency() {
  return useMutation({ mutationFn: api.setBackupEmailFrequency, onSuccess: useStoreBackupEmail() });
}
