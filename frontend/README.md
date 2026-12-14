# Al Karim Printers — frontend

Screens for the printing press management system (memos with partial payments, customers,
expenses, other income, income vs expense reports, settings, users). Talks to the Django API
in `../backend`. Project rules: `AGENTS.md` and `../docs/CODING_STANDARDS.md`.

## Stack

- Next.js 16 (App Router) as a **static export**, React 19, TypeScript 6
- Tailwind CSS 4, shadcn/ui, Radix, lucide-react
- TanStack Query + axios, nuqs (URL state), react-hook-form + zod
- next-intl (English + Bangla), vitest, ESLint 9, Prettier, Husky + lint-staged

## Develop

Requires Node >= 20.9 and pnpm >= 10, and the Django API running on port 8000
(see `../CLAUDE.md`).

```bash
pnpm install
pnpm dev        # http://localhost:3000 — /api and /admin are proxied to Django
```

## Scripts

| Script           | Description                        |
| ---------------- | ---------------------------------- |
| `pnpm dev`       | Dev server with the API proxy      |
| `pnpm build`     | Static export to `out/`            |
| `pnpm test`      | Unit tests (vitest, `tests/unit/`) |
| `pnpm lint`      | ESLint                             |
| `pnpm typecheck` | Generate Next types, run `tsc`     |
| `pnpm format`    | Prettier                           |

## Deploy

Build on your machine (the 1 GB server doesn't need Node), then copy `out/` to the server,
where nginx serves it and proxies `/api/` and `/admin/` to gunicorn:

```bash
pnpm build
rsync -avz --delete out/ user@SERVER:/var/www/alkarim/
```

## Structure

- `app/[locale]/` — thin route files: `(auth)`, `(dashboard)`, `(print)`, `(marketing)`
- `src/features/<module>/` — screens (`components/`), TanStack Query hooks, API services, types
- `src/components/` — shared `ui` (shadcn), `layout`, `forms`, `feedback`, `common`
- `src/lib/` — http client, money/date helpers, RBAC permission catalog
