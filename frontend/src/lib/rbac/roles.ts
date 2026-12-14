// Every role the backend knows (core.models.Role). Labels live under `dashboard.roles`.
export const ROLES = ["owner", "manager", "accountant", "storekeeper", "staff"] as const;

export type Role = (typeof ROLES)[number];
