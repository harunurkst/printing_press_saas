# Coding Standards — Al Karim Printing Press SaaS

These rules apply to every change. When a rule and a shortcut conflict, the rule wins.
When two rules conflict, the earlier section wins.

Users are non-technical press staff (counter, store, accounts). Judge every decision by:
**can a new counter clerk use it after one shift, and are the money numbers always right?**

---

## 1. Principles (in priority order)

1. **Money is always correct.** Financial rows are never silently changed, approximated or lost.
2. **KISS.** Write the simplest code that solves today's problem. A junior Django dev should be
   able to follow any file in one read.
3. **YAGNI.** Build only what the current phase in `docs/PLAN.md` needs. No config option,
   abstraction or dependency "for later".
4. **Rule of three.** Duplicate once; abstract on the third repetition, not before.
5. **SOLID where it pays:**
   - Single responsibility: views handle HTTP, services hold business rules, models hold data
     and invariants. A view that calculates a due amount is a bug.
   - Interfaces/abstractions only at real seams that vary (e.g. an SMS gateway). Never for
     internal code with one implementation. No "manager/factory/strategy" layers.
   - Prefer small functions over class hierarchies. Inheritance only for Django idioms
     (abstract base models).
6. **Boring technology.** Use Django/DRF/Postgres built-ins before adding a package. Every new
   dependency needs a one-line reason in the commit message.

## 2. Backend architecture (Django + DRF)

- One Django app per module: `core`, `invoicing`, `inventory`, `expenses`, `attendance`.
  Code goes in the app that owns the data it changes. Apps may read each other's models but
  write only through the owning app's services.
- Per app, keep this layout and no more until needed:
  `models.py`, `services.py`, `serializers.py`, `views.py`, `urls.py`, `permissions.py` (if any),
  `admin.py`, `tests/`.
- **All writes go through a service function** in `<app>/services.py`, one function per business
  action (`create_invoice()`, `add_payment()`, `cancel_invoice()`, `record_stock_out()`).
  - Wrapped in `transaction.atomic()`.
  - Takes `org` and `user` as explicit arguments, plus plain data. No `request` objects in services.
  - Raises `core.exceptions.BusinessError` (mapped to HTTP 400) for rule violations.
- Exception: plain reference-data CRUD (sections, users, customer profile edits) may save through
  a `ModelSerializer` via `TenantViewSet`. Anything touching money, stock or status goes through
  a service.
- **Reads may be plain querysets** in views. Don't route simple GETs through services.
- Serializers validate input shape. Business rules live in services, not serializers.
- Invariants that must always hold go in the database too (`UniqueConstraint`,
  `CheckConstraint`), not only in Python.
- Status fields are `TextChoices`. Status changes only through a service that checks the
  current state. Never `obj.status = X; obj.save()` in a view.
- **No stored balances.** Due amounts, stock on hand and similar totals are derived by summing
  rows (payments, stock movements). Use DB aggregation/annotation, not Python loops.
- API is versioned under `/api/v1/`. Use DRF `ModelViewSet`/`GenericViewSet` and routers.
  Custom actions (`@action`) for business verbs: `POST /invoices/{id}/payments/`, `/cancel/`.
- Always paginate list endpoints. Use `select_related`/`prefetch_related` on list views; no N+1.

## 3. Multi-tenancy (non-negotiable)

- Every business model inherits `core.models.TenantModel` (FK `organization`, `created_at`,
  `updated_at`, `created_by`). Only child rows reached solely through a tenant-scoped parent
  (e.g. `InvoiceItem`) may skip it.
- The organization always comes from `request.user.organization`. **Never accept
  `organization` / `organization_id` from the client.** It is not a serializer field.
- All tenant API views inherit `core.views.TenantViewSet`, which filters `get_queryset()` by the
  user's organization and passes the org into services. Don't re-implement scoping per view.
- **List `TenantViewSet` first in the bases**: `class X(TenantViewSet, mixins.CreateModelMixin)`.
  Otherwise DRF's mixin `perform_create` wins and the organization isn't set
  (`core/tests/test_tenant_viewsets.py` enforces this).
- Services look up objects with `organization=org` themselves (`Model.objects.get(organization=org,
  pk=id)`), so a service called with another tenant's id raises `DoesNotExist` → 404.
- Rows that must not change concurrently (an invoice taking a payment) are locked with
  `select_for_update()` inside the service. Per-org counters lock the Organization row with
  `select_for_update(no_key=True)` so other inserts referencing the org aren't blocked.
- Uniqueness is per tenant: `UniqueConstraint(fields=["organization", "mobile"])`, never global.
- Another tenant's object id returns **404**, not 403, and never data.
- Cache keys and file paths include the organization id.

## 4. Money, numbers and dates

- Money: `DecimalField(max_digits=12, decimal_places=2)`. **Never float**, in Python or in tests.
- Quantities: `DecimalField(max_digits=12, decimal_places=3)`. Stock may be fractional (reams, kg).
- Totals are computed on the server. The frontend may show a preview, but displays and prints
  the server's value.
- Store datetimes in UTC (`USE_TZ=True`). Display in `Asia/Dhaka`. Use `timezone.localdate()`
  for "today", never `date.today()`.
- Mobile numbers are normalized to `01XXXXXXXXX` (11 digits) by one shared function in
  `core/validators.py` before saving or searching.

## 5. Role-based access

- Permission strings like `"invoice.create"` and what each default role starts with are defined
  in **one place**: `core/permissions.py`. Each organization's roles are `core.models.Role` rows
  that its owner edits; write them only through `core/services.py`.
- Viewsets declare what they need per action:
  `required_permissions = {"list": "invoice.view", "create": "invoice.create", "pay": "invoice.pay"}`.
  **Deny by default:** unlisted actions are refused, and the global DRF permission is `DenyAll`,
  so a non-viewset view must set `permission_classes` explicitly.
- Never check role names (`if user.role == "owner"`) in views or services; check permissions.
- Hiding a button in the UI is not security. The API enforces every rule.

## 6. Frontend (Next.js static export + TypeScript)

- TypeScript `strict`. No `any` (use `unknown` and narrow).
- Static export only: no Node server in production, so no server actions, route handlers,
  middleware, `cookies()` or dynamic segments. Detail pages use `?id=`. Details in
  `frontend/AGENTS.md`.
- API types live in `src/features/<module>/types.ts`; API calls in
  `src/features/<module>/services/`. Never inline `fetch`/axios in components.
- **TanStack Query for all server state.** No server data in `useState`/context. Mutations
  invalidate the queries they affect.
- Forms: `react-hook-form` + `zod`. Show server validation errors on the right field.
- Use the shared `src/components/ui` primitives (shadcn/ui + Tailwind). Don't restyle one-off
  buttons/inputs.
- Folder per feature: `src/features/<module>/` holds that module's screens, hooks and services;
  `app/` route files stay thin.
- **Keyboard-first** on work screens: logical Tab order, Enter submits, Esc cancels, visible focus.
- **Search before create:** invoice entry starts with a mobile-number search. Picking an existing
  customer must take fewer keystrokes than creating a duplicate.
- Error messages tell the user what to do next ("Mobile number must be 11 digits"), never codes
  or "Something went wrong" alone.
- Print layouts (memo/invoice) use print CSS and bundled fonts, so they work without internet.

## 7. Testing (TDD)

- **Test first for business logic:** services, permission rules, tenant scoping and money math.
  Red → green → refactor. UI styling is exempt from test-first.
- **Every bug fix starts with a failing regression test.**
- Test behavior through public entry points (service functions, API endpoints), not private
  helpers, so tests survive refactoring.
- **Every new endpoint ships with at least four tests:** happy path, validation error,
  wrong role → 403, other tenant's object → 404.
- Tools: `pytest` + `pytest-django` + `factory_boy` (backend); `vitest` + React Testing Library
  (frontend). Query the UI by role/label, not test ids.
- Tests don't depend on order or wall-clock time (use `freezegun`/`time-machine` where dates matter).
- Coverage floor: 80% backend (CI gate). Services and permissions should be close to 100%.
  Never write assertion-free tests to raise the number.
- Tests run against PostgreSQL, the same engine as production (locking and constraints differ in SQLite).

## 8. Style and tooling

- Python 3.13. `ruff check` + `ruff format` (line length 100). Type hints on services and public
  functions.
- Frontend: `eslint` + `prettier`. `npm run typecheck` must pass.
- Names: English in code; user-facing text goes through the translation layer, in English and
  Bangla (every key in both `messages/*.json`; digits stay English).
- Comments explain **why**, not what. Delete commented-out code.
- Migrations: one logical change per migration; never edit an applied migration.
- Commits are small and focused, with an imperative subject ("Add partial payment to invoice").

## 9. Security

- Session authentication with CSRF (same-site SPA). Argon2 password hasher. Rate-limit login.
- All input passes through a DRF serializer or zod schema. No raw `request.data` into the ORM.
- No raw SQL string interpolation. ORM or parameterized queries only.
- Secrets only in environment variables (`.env`, never committed). `DEBUG=False` in production
  and `manage.py check --deploy` passes.
- Don't log personal data (customer names, mobiles, addresses).
- No `dangerouslySetInnerHTML`.

## 10. Never do

- Float for money. Stored balance or stock-on-hand columns.
- Trusting client-sent organization, price totals, due amounts or memo numbers.
- Hard-deleting financial rows (invoices, payments, expenses). Cancel/void with a reason instead.
- Business logic in views, serializers or React components.
- Adding a dependency, abstraction layer or setting "for later".
