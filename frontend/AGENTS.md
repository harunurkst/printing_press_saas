<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# UI components: shadcn first

Theming is token-based (see `app/globals.css`). shadcn components read those tokens, so colors, radius and dark mode work automatically. Follow this order whenever a feature needs UI:

1. **Check what is installed** in `src/components/ui/`. If a suitable component exists, use it.
2. **If it is not installed, add it from shadcn** before writing anything custom: `pnpm exec shadcn add <component>` (e.g. `input`, `card`, `dialog`, `table`, `form`, `select`). Use `--dry-run` to preview.
3. **Compose, don't reinvent.** Build larger pieces (forms, tables, dashboards) from shadcn primitives. Only write a custom component when no shadcn component or composition fits.
4. **Never hard-code colors** (no hex, rgb, or raw palette utilities like `bg-green-500`). Use semantic utilities such as `bg-background`, `text-foreground`, `bg-primary`, `text-muted-foreground`, `border-border`. Do not use the raw `--color-brand-*` primitives in components. Status colours come from `TONE` in `src/lib/statusStyles.ts`.
5. **Do not hand-edit** generated files in `src/components/ui/` for one-off styling. Pass `className` or change the tokens in `app/globals.css` instead.
6. Icons come from `lucide-react`. Merge classes with `cn()` from `@/lib/utils`.

7. **shadcn CLI quirk:** `shadcn add` may write `import { cn } from "cn"` and install an unrelated
   npm package named `cn`. Change the import to `@/lib/utils` and `pnpm remove cn`.

Before finishing a feature, `pnpm test`, `pnpm lint`, `pnpm typecheck` and `pnpm build` must pass.
Project-wide rules (money, tenancy, forms, keyboard-first, testing) are in
`../docs/CODING_STANDARDS.md`; they apply here too.

# Static export (no Node server in production)

`pnpm build` writes plain files to `out/`; nginx serves them and proxies `/api/` to Django.
`pnpm dev` proxies `/api/` and `/admin/` to Django (`DEV_API_ORIGIN`, default
`http://127.0.0.1:8000`) so the browser sees one origin, as in production.

- Not available: `cookies()`/`headers()`, proxy/middleware, server actions, route handlers,
  rewrites in production, dynamic segments without `generateStaticParams`.
- Detail pages use a query param, not a dynamic segment: `/dashboard/invoices/view/?id=12`
  (`useIdParam()`). Links end with `/` (`trailingSlash: true`).
- Every server page/layout calls `await initLocale(params)` (`@/i18n/static`) before using
  translations, including layouts that render translated server components.
- A dashboard page is a thin server file (metadata + `initLocale`) that renders a client screen
  from `src/features/<module>/components/` inside `<Suspense>` (needed for `useSearchParams`/nuqs)
  and `<PermissionGuard>`.

# Data, forms and money

- Server state only through TanStack Query hooks in `src/features/<module>/hooks/queries.ts`;
  API calls only in `src/features/<module>/services/`, with paths relative to `/api/v1`
  (`axios.get("/invoices/")`; the prefix is the axios `baseURL`). Mutations invalidate what
  they change, including `["finance", "reports"]` when money moves.
- Money arrives as decimal strings. Never `parseFloat` for math: previews use `src/lib/money.ts`
  (BigInt cents, half-up) and display uses `<Money>`; signs ("has due?") use `moneySign()`.
  The server's numbers are the ones saved and printed. Dates: `todayInDhaka()` and, in components, `useDateFormat()` from
  `src/lib/dates.ts`. Dates show and are typed as DD/MM/YYYY: use `DateInput` / `FormDateInput`
  (`src/components/forms/`), never `<Input type="date">`. Customer numbers are shown with `<PhoneLink>`.
  Detail URLs come from `src/features/invoicing/links.ts`.
- Forms: react-hook-form + zod; shared fields (amount, date, mobile) in `src/lib/validation.ts`.
  Zod messages are keys under `forms.` (`"validation.amount"`), shown by `<FieldErrorText>`.
  Server errors: `useServerErrors(setError, fields, fieldMap)` puts them on the fields; the rest
  go in `<FormAlert messages={...}>`. Show a failed request with `<ErrorState error={q.error}>`
  or `<FormAlert error={mutation.error}>`: errors the browser detects itself (offline, timeout)
  have no text, only a `code`, translated by `useErrorText()`.
- Keyboard-first: work forms use `onKeyDown={enterToNextField}` (Enter = next field,
  Ctrl/Cmd+Enter = save). Global keys (`useGlobalShortcuts`): F2 = new memo, F3 = memo search,
  `/` = focus the memo search box when it is on screen.
- Memo search sends one `q` to the API (memo no., any part of the mobile, or name; rules in
  backend `invoicing/filters.py` and `src/features/invoicing/search.ts`; keep them in step).
- User-facing text lives in `messages/en.json` and `messages/bn.json` (English/Bangla switch in
  the top bar and on the sign-in page). Add every new key to **both** files;
  `tests/unit/messages.test.ts` fails on missing keys or mismatched `{placeholders}`.
- Digits stay English in both languages. Pass numbers to `t()` as they are; never use a plural's
  `#` or `{x, number}` in messages (they print Bangla digits); write `{count}` instead.
  `tests/unit/messages.test.ts` checks both. Django's own error messages are English.

# Roles and permissions (RBAC)

The UI gates on **permissions**, never on role names. Hiding UI is convenience only; the Django
API enforces every rule.

- The permission strings in `src/lib/rbac/permissions.ts` mirror the backend's
  `core/permissions.py`. Roles are each press's own, kept **only in the backend**; the signed-in
  user's permissions come from `GET /api/v1/auth/me/` (`useSession()`, below `<AuthGate>`).
- **Never write `user.role === "owner"`** (or similar). Check a permission.
- Gating tools:
  - Parts of a page: `<Can permission={PERMISSIONS.X}>` or `useCan()`.
  - Whole pages: `<PermissionGuard permission={PERMISSIONS.X}>` (client component).
  - Navigation: each item in `src/components/layout/dashboard-nav.ts` has a `permission`.
- New permission: add it in the backend first, then to `PERMISSIONS` here, then gate the nav
  item, page and controls. Label it under `users.roles.permissions` in both message files. Role names: `useRoleName()`.
- Auth is a Django session cookie + CSRF (axios sends `X-CSRFToken` from the `csrftoken`
  cookie). Django rotates the token at login; a 401 anywhere sends the user to `/login?next=`.

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
