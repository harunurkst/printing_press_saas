// Roles belong to each press and are edited in the app. The ones a new press starts with carry
// a `key`, so their names can be translated (`dashboard.roles`) until someone renames them.
export type DefaultRoleKey = "owner" | "manager" | "accountant" | "storekeeper" | "staff";

export type RoleRef = { id: number; name: string; key: DefaultRoleKey | "" };
