import { axios } from "@/lib/http";

/** Daily: each email holds that day's data. Weekly: one email on Thursday with the week's. */
export type BackupFrequency = "daily" | "weekly";

/**
 * Where the press's backup is emailed. It is sent only to a confirmed address, and only
 * while the owner's switch (`enabled`) is on.
 */
export type BackupEmail = {
  email: string;
  confirmed: boolean;
  enabled: boolean;
  frequency: BackupFrequency;
};

export function getBackupEmail(): Promise<BackupEmail> {
  return axios.get("/backup-email/");
}

/** A new address is mailed a code; "" stops the backup email. */
export function setBackupEmail(email: string): Promise<BackupEmail> {
  return axios.post("/backup-email/", { email });
}

export function confirmBackupEmail(code: string): Promise<BackupEmail> {
  return axios.post("/backup-email/confirm/", { code });
}

/** Pauses or resumes the backup email; the confirmed address is kept. */
export function setBackupEmailEnabled(enabled: boolean): Promise<BackupEmail> {
  return axios.post("/backup-email/enabled/", { enabled });
}

export function setBackupEmailFrequency(frequency: BackupFrequency): Promise<BackupEmail> {
  return axios.post("/backup-email/frequency/", { frequency });
}
