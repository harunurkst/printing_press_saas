import { axios } from "@/lib/http";

/**
 * Where the press's daily export is emailed. It is sent only to a confirmed address, and only
 * while the owner's switch (`enabled`) is on.
 */
export type BackupEmail = { email: string; confirmed: boolean; enabled: boolean };

export function getBackupEmail(): Promise<BackupEmail> {
  return axios.get("/backup-email/");
}

/** A new address is mailed a code; "" stops the daily email. */
export function setBackupEmail(email: string): Promise<BackupEmail> {
  return axios.post("/backup-email/", { email });
}

export function confirmBackupEmail(code: string): Promise<BackupEmail> {
  return axios.post("/backup-email/confirm/", { code });
}

/** Pauses or resumes the daily email; the confirmed address is kept. */
export function setBackupEmailEnabled(enabled: boolean): Promise<BackupEmail> {
  return axios.post("/backup-email/enabled/", { enabled });
}
