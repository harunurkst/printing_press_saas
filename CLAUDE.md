# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

Multi-tenant SaaS for printing presses: invoices (memos) with partial payments, stock, expenses,
attendance, role-based access. Django 5.2 + DRF backend, Next.js 16
(static export) + TypeScript frontend, PostgreSQL. Frontend rules: `frontend/AGENTS.md`.

- **Plan, data model, phases and open questions:** `docs/PLAN.md`. Build only the current phase.
- **Coding standards (mandatory for every change):**

@docs/CODING_STANDARDS.md

## Key architecture points (details in the files above)

- Tenant = `request.user.organization`. Business models inherit `core.models.TenantModel`;
  API views inherit `core.views.TenantViewSet`. The client never sends an organization id.
- All writes go through `<app>/services.py` functions (atomic, take `org` and `user` explicitly).
- Due amounts and stock on hand are derived from Payment / StockMovement rows, never stored.
- Income vs expense reports (`finance/reports.py`) are computed from Invoice, Payment and
  finance `Entry` rows; figure definitions live in `docs/PLAN.md` §6. Keep them in sync.
- Money rows (Payment, finance Entry) are never edited or deleted: invoices are cancelled
  (with an automatic refund row), entries are voided with a reason.
- Roles are per-organization rows (`core.models.Role`, written through `core/services.py`);
  permission strings and the default roles are defined in `core/permissions.py`. Viewsets declare
  `required_permissions = {"list": "invoice.view", ...}`; any unlisted action is denied, and the
  global DRF default is `DenyAll`.

## Commands

Backend (Phases 0–3 done: core, invoicing, finance, inventory). Postgres runs in Docker on port **5433** (a local Postgres uses 5432).

```bash
docker compose up -d db                              # from repo root; needed for dev AND tests
cd backend && source .venv/bin/activate              # venv: python3 -m venv .venv && pip install -r requirements-dev.txt
cp .env.example .env                                 # first time only; set SECRET_KEY
python manage.py migrate
python manage.py runserver
python manage.py create_organization --name "X Press" --owner-username owner   # new tenant + default categories (prompts password)

pytest                                               # all tests + coverage gate (80%)
pytest invoicing/tests/test_services.py::test_partial_payments_until_paid --no-cov   # single test
ruff format . && ruff check . && mypy .
python manage.py makemigrations --check --dry-run    # no missing migrations
```

Frontend (screens for Phases 0–3 done). pnpm; `pnpm dev` on :3000 proxies `/api/` to Django on :8000,
so run both. Production is `pnpm build` → static files in `out/` served by nginx (no Node server).

```bash
cd frontend && pnpm install
pnpm dev                                             # needs `python manage.py runserver` running
pnpm test                                            # vitest unit tests (tests/unit/)
pnpm exec vitest run tests/unit/money.test.ts        # single test file
pnpm lint && pnpm typecheck && pnpm build            # all must pass; build writes out/
```

Tests run against real Postgres (`transaction=True` tests in `invoicing/tests/test_concurrency.py`
use threads to check memo numbering and overpayment races).

## API notes for the frontend

- Session auth: `GET /api/v1/auth/csrf/` → `POST /auth/login/` with `X-CSRFToken` header.
  Django **rotates the CSRF token on login**: re-read the `csrftoken` cookie after login.
- `GET /auth/me/` returns the user's `permissions` list; use it to show/hide UI.
- `GET /auth/me/` also carries the press (`organization`: name, address, phone, tagline, proprietor, email, facebook)
  printed on memos;
  `PATCH /organization/` edits it (own press only, no id; needs `settings.manage`).
- `data.export` (Owner only by default) gates the owner's own copies: `GET /invoices/copies/`
  (a date range's memos in full, saved as one PDF from `/print/invoices/`) and the daily export
  email (`/backup-email/`, `core/exports.py`, `manage.py send_daily_exports` from cron).
  Details in `docs/PLAN.md` §8, Phase 5.
- Report drill-down: `GET /reports/sales|collections|other-income|expenses/?date_from&date_to`
  list the rows behind each figure, from the same querysets as `/reports/summary/` (keep them shared).
- Activity log: `GET /activity/` (`activity.view`, Owner only by default) is read from existing rows
  (`core/activity.py`); a new kind of action that should show there needs a source added there.
- Public website (`website` app, PLAN decision 9): `GET /site/` (no sign-in) is what the landing page
  shows; the dashboard edits it through `GET|PATCH /website/`, `PUT|DELETE /website/logo/`,
  `/website/categories/` and `/website/items/` (create, PATCH, DELETE, `move/`, `photo/`), all
  `settings.manage`. Rewordable text keys are listed in `website/texts.py` and
  `frontend/src/features/website/texts.ts` (a unit test keeps them equal).
- Money/quantities are JSON strings (`"700.00"`). Business errors come back as 400
  `{"field": ["message"]}` or `{"detail": "message"}`.
