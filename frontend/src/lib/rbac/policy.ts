import type { Permission } from "./permissions";

/** What a gate (component, nav item, page) asks for. Exactly one form per gate. */
export type Requirement =
  { permission: Permission } | { anyOf: readonly Permission[] } | { allOf: readonly Permission[] };

/** Deny by default: an empty set (signed out / unknown) satisfies nothing. */
export function satisfies(granted: ReadonlySet<Permission>, requirement: Requirement): boolean {
  if ("permission" in requirement) return granted.has(requirement.permission);
  if ("anyOf" in requirement) return requirement.anyOf.some((p) => granted.has(p));
  return requirement.allOf.every((p) => granted.has(p));
}
