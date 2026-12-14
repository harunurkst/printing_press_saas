// NEXT_PUBLIC_* values are only inlined into the browser bundle when read as a literal
// `process.env.NEXT_PUBLIC_X`. Dynamic lookups like `process.env[key]` are NOT inlined.

/**
 * Origin of the Django API. Empty (the default) means same origin: in production nginx serves
 * the static app and proxies /api to Django; in `pnpm dev` Next rewrites /api to Django.
 * Same origin keeps the session cookie and CSRF protection working with no CORS setup.
 */
export const API_ROOT_URL = process.env.NEXT_PUBLIC_API_ROOT_URL ?? "";
