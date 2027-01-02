# Plan — Al Karim Printing Press Management (SaaS)

Status: **Phases 0–3 done, backend and frontend (core, invoicing, finance, inventory). Next: Phase 4 attendance.** Coding rules: `docs/CODING_STANDARDS.md`.

## 1. Goal and scope

A multi-tenant web app that lets a printing press run its counter and back office:

| Module | v1 scope |
|---|---|
| Invoice (memo) | Create memo for a customer found by mobile, line items, discount, partial payments, due tracking, print |
| Stock | Items (paper, ink, plates…), stock in / out / adjust, on-hand, low-stock list |
| Finance (basic accounting) | Expenses and other income by category, void with reason, income vs expense report (sales, collections, expenses, profit, net cash, due) |
| Attendance | Employees, daily attendance sheet, monthly summary |
| Role-based access | Each organization's own roles, permissions enforced by the API |

Out of v1 (later, only if asked): double-entry accounting (journals, chart of accounts, balance
sheet), daily cash book / drawer closing, payroll, SMS, online payment,
self-service signup and billing plans, mobile app.

## 2. Architecture

```
Browser (React SPA)  ──HTTPS, session cookie + CSRF──►  Django + DRF  ──►  PostgreSQL
```

- **Modular monolith**: one Django project, one app per module. No microservices, no Celery
  in v1 (nothing needs background work yet).
- **Multi-tenancy: shared database, shared schema, `organization_id` on every business row.**
  The tenant comes from the logged-in user (`user.organization`), not from a subdomain. This is
  the simplest SaaS model that stays safe, and it can grow to subdomains later without data changes.
- **Layers**: `views` (HTTP) → `services` (business rules, transactions) → `models` (data +
  DB constraints). Reads may query models directly.
- Platform admin (you) creates organizations and their owner users in Django admin for v1.

### Stack

| Layer | Choice |
|---|---|
| Backend | Python 3.13, Django 5.2, Django REST Framework |
| DB | PostgreSQL 16 (Docker in dev) |
| Frontend | Next.js 16 static export (`out/`, served by nginx) + React 19 + TypeScript, TanStack Query, react-hook-form + zod, Tailwind + shadcn/ui, next-intl (English + Bangla) |
| Tests | pytest, pytest-django, factory_boy · vitest, React Testing Library |
| Quality | ruff (lint + format), mypy on services · eslint, prettier, tsc |
| Deploy | Docker image (gunicorn) + nginx serving the built SPA. Later phase. |

### Repository layout

```
al_karim_soft/
  CLAUDE.md
  docker-compose.yml          # postgres for dev
  docs/PLAN.md, docs/CODING_STANDARDS.md
  backend/
    config/settings/{base,dev,test,prod}.py
    core/        # Organization, User, roles/permissions, TenantModel, TenantViewSet, BusinessError
    invoicing/   # Section, Customer, Invoice, InvoiceItem, Payment
    inventory/   # StockItem, StockMovement
    finance/     # Category, Entry (expense / other income), income-vs-expense reports
    attendance/  # Employee, Attendance
  frontend/
    app/[locale]/   src/features/<module>/{components,hooks,services}/   src/components/ui/
```

## 3. Core: tenancy, users, roles

**Models**
- `Organization`: name, address, phone, tagline, proprietor, email, facebook (memo header and
  footer), logo (for memo header, not built yet), is_active.
- `User` (custom, from day one): username/mobile login, name, `organization` FK, `role`, is_active.
  One user belongs to one organization (simple; revisit only if a person must work for two presses).
- `TenantModel` (abstract): `organization` FK, `created_at`, `updated_at`, `created_by`.

**Roles (each organization's own, added 2026-12-19)**

A new organization starts with these five:

| Permission | Owner | Manager | Accountant | Storekeeper | Staff |
|---|:-:|:-:|:-:|:-:|:-:|
| Manage users & roles | ✓ | | | | |
| Settings (sections, categories) | ✓ | ✓ | | | |
| Invoice: view / create / edit | ✓ | ✓ | ✓ | | view, create |
| Invoice: take payment | ✓ | ✓ | ✓ | | |
| Invoice: cancel | ✓ | ✓ | | | |
| Payment & delivery reminders | ✓ | | | | |
| Invoice: edit history | ✓ | | | | |
| Activity log (everyone's actions) | ✓ | | | | |
| Stock: view | ✓ | ✓ | ✓ | ✓ | ✓ |
| Stock: in / out / adjust | ✓ | ✓ | | ✓ | |
| Expense & other income: view / record | ✓ | ✓ | ✓ | | |
| Expense & other income: void | ✓ | ✓ | | | |
| Attendance: mark | ✓ | ✓ | | | |
| Reports & dashboard | ✓ | ✓ | ✓ | | |

Kept as `Role` rows (name, permission list); `User.role` points at one. The permission strings,
the defaults and what each permission needs (`REQUIRED_WITH`) are in `core/permissions.py`;
checked by `ActionPermission` via each viewset's `required_permissions`.

Rules (`core/services.py`): the Owner role always has every permission and can't be changed or
deleted. Nobody edits their own role, or gives, edits or takes over more than they have
themselves. A role in use can't be deleted. `GET/POST /roles/`, `PATCH/DELETE /roles/{id}/`
(`users.manage`).

## 4. Invoice (memo) — v1 detail

**Models**
- `Section`: name (the department, e.g. Offset, Digital, Binding — §9). Unique per org.
- `Customer`: `mobile` (**unique per org, main identifier**), name, address.
- `Invoice`: `memo_no` (int, unique per org), `date`, `customer` FK, **snapshot** of
  customer name/mobile/address at time of memo, `discount`, `status`
  (`active` / `cancelled`), cancel_reason, note, optional promised `delivery_date` and
  `payment_due_date` (not before the memo date), `order_status` (`pending` / `working` /
  `ready` / `delivered`; any stage may be picked, frozen once the memo is cancelled), optional
  `assigned_to` (an employee's name typed by hand) and `channel` (`online` / `offline`), both
  set with the memo, listed, and in its edit history; neither is printed.
- `InvoiceItem`: invoice FK, `section` FK (each line has its own section), description,
  gsm, quantity, unit_price, line_total (`unit_price` null = price typed by hand, rule 16).
- `Payment`: invoice FK, `kind` (payment / refund), amount (> 0), paid_at, method
  (cash / bKash / Nagad / bank), received_by, note.
- Memo numbering: no extra table. `create_invoice` locks the Organization row
  (`FOR NO KEY UPDATE`) and takes `max(memo_no) + 1`; a unique (organization, memo_no)
  constraint is the backstop. Invoices are never deleted, so numbers are never reused.

**Rules (all in `invoicing/services.py`, test-first)**
1. Memo number is assigned by the server: next number for that organization, no gaps from
   concurrent requests, never reused, never sent by the client.
2. Customer lookup by mobile: the counter types the mobile; if found, name and address fill in;
   if not, the customer is created with the invoice in the same transaction.
3. The invoice copies name/address at creation, so old memos still print correctly after a
   customer changes address.
4. `subtotal = Σ line_total`, `total = subtotal − discount`, `0 ≤ discount ≤ subtotal`.
5. `paid = Σ payments − Σ refunds`, `due = total − paid`. Derived, never stored. Payment status shown as
   **Unpaid / Partial / Paid** from these numbers.
6. Partial payment: any amount `0 < amount ≤ balance` (rule 11). Overpayment is rejected. An
   advance can be taken when the invoice is created (same transaction).
7. Editing an active invoice is allowed, but the new total can't fall below what is already paid.
8. Cancel needs a reason. If anything was paid, a refund of the net paid amount is recorded in
   the same transaction (`Payment.kind = refund`). Cancelled invoices stay visible, can't be
   edited and can't take payments.
9. Invoices and payments are never hard-deleted.
10. **Previous dues are carried forward, not re-billed.** A memo's `total` is only its own lines.
    The customer's older unpaid memos (lower memo number, active) are shown on it with their memo
    numbers: `payable = total + previous due`, `balance` = what is still unpaid on them and on
    this memo. All derived, so sales and outstanding due count every taka once.
11. **Oldest due is paid first.** An advance or payment taken on a memo pays the older memos
    before the memo itself (at most up to `balance`). Each part is a Payment on the memo it
    clears, with `collected_on` = the memo it was taken on. Cancelling that memo refunds only
    the money on its own lines; what cleared older memos stays there.
12. **Installments.** While something is due, the promised `payment_due_date` can be changed, with
    a payment (`next_due_date`) or on its own, to today or later. Every change is kept as a
    `DueDateChange` row (old date, new date, who, when). The memo page lists each payment with the
    due left after it.
13. **The printed memo shows only totals** (total, previous due, paid, due). Single payments,
    payment dates and due date changes are internal and never printed.
14. **The latest memo's payment date counts.** Once a customer has a newer unpaid memo, the older
    memos' payment dates stay on record but are no longer shown as overdue or asked for; they
    point to the newer memo (`latest_due_memo`). Balances and payments are not affected.
15. **Payment reminders (owner's dashboard).** Each customer who owes money has at most one
    reminder: the payment date of their newest unpaid memo (rule 14), with their whole due. Listed
    when the date has passed or is within 3 days. Each row shows that memo's order status;
    overdue rows are highlighted. If that memo has no date, the customer is listed
    under "no date". In the app only; no SMS or email.
18. **Delivery reminders (added 2027-01-01, owner's dashboard and `/dashboard/deliveries/`).**
    Active memos with a promised delivery date that has passed or is within 3 days and whose job
    is not delivered yet, earliest first; overdue rows are highlighted. Each row shows the
    customer, memo, memo date, delivery date, order status and who it is assigned to. The full
    page filters by delivery date range (replacing the 3-day window) and order status (a status,
    Delivered included, shows only that stage). Same `invoice.reminders` permission as payment
    reminders. In the app only; no SMS or email.

16. **A line is priced one of two ways:** quantity × rate (server computes the total), or a total
    typed in by hand (no rate; quantity optional). Sending both a rate and a total is rejected.
17. **Edit history (owner only).** Every saved change to a memo after it is created (lines, memo,
    delivery and payment dates, discount, total, note, order status, cancel) is kept as an
    `InvoiceChange` row: old and new values, who, when. Never edited or deleted. Payments are not
    repeated there; they are already listed on the memo. Changes made before this was added are
    not in it.

**API (`/api/v1/`)**
- `GET /invoices/{id}/history/` (`invoice.history`)
- `GET /customers/?mobile=017…` lookup · `GET/POST/PATCH /customers/`
- `GET/POST /sections/`
- `GET/POST /invoices/`, `GET/PATCH /invoices/{id}/` (filters: date range, section of any line, status, order status, channel, due only, mobile)
- `POST /invoices/{id}/payments/`, `POST /invoices/{id}/cancel/`,
  `POST /invoices/{id}/payment-due-date/` (`invoice.pay`),
  `GET /invoices/reminders/?no_date=` (`invoice.reminders`),
  `GET /invoices/deliveries/?date_from&date_to&order_status` (`invoice.reminders`),
  `POST /invoices/{id}/order-status/` (`invoice.status` permission)
- `GET /customers/{id}/invoices/` (customer history with total due)

**Screens**
- New memo (one screen, keyboard-first): mobile → customer → dates → items (section per line) → discount →
  advance → Save & Print.
- Memo list with filters, due list.
- Memo detail: items, payment history, "Take payment", "Cancel".
- Print view (A5) with press logo and header.

**Not built yet:** recording a money-back refund against a memo (asked 2026-12-19, put off by
the owner). Today a refund row is written only when a memo is cancelled.

## 5. Stock

- `StockItem`: name, unit (sheet, ream, kg, litre, piece), reorder_level, is_active. Unique name per org.
- `StockMovement`: item, type (`in` / `out` / `adjust`), quantity (signed), unit_cost (for `in`),
  date, note, created_by.
- On hand = Σ quantity. A stock-out can't take stock below zero (checked with the item row locked).
- **Low** = on hand ≤ reorder_level. An item's unit can't change after creation.
- Movements are never edited or deleted; a mistake is corrected with an adjustment.
  **Adjust** takes the physically counted quantity (≥ 0) and a required reason; the server stores
  the difference. Inactive items take no movements. Date defaults to today, never in the future.
- Permissions: `stock.view` (every role), `stock.edit` (items + in/out/adjust: owner, manager,
  storekeeper).
- API: `/stock-items/` (list/create/edit; `?low=&is_active=&search=`),
  `POST /stock-items/{id}/stock-in/ | stock-out/ | adjust/`, `/stock-movements/` (read-only;
  `?item=&type=&date_from=&date_to=`).
- Screens: item list with on-hand and low-stock highlight, stock in, stock out, movement history.
- Later (not v1): automatically consuming stock from an invoice.

## 6. Finance — basic accounting (expense, other income, reports)

Simple income/expense bookkeeping, **not double-entry**. Every money movement is already a dated
row (Payment, Entry), so double-entry can be layered on later without data changes.

**Models (`finance` app)**
- `Category`: `kind` (expense / income), name, is_active. Unique per (org, kind, name).
  `kind` can't change after creation. Defaults seeded for new orgs — expense: Paper & stock
  purchase, Salary, Rent, Electricity, Transport, Maintenance, Other; income: Scrap sale, Other.
- `Entry`: `kind` (expense / income), category, date, amount (> 0), method
  (cash / bKash / Nagad / bank), note, voided_at / voided_by / void_reason.
  One model for both kinds; the API exposes `/expenses/` and `/incomes/` separately.

**Rules (`finance/services.py`, test-first)**
1. Category must belong to the org, be active and match the entry's kind.
2. Amount > 0, date not in the future.
3. Entries are never edited or deleted. A mistake is **voided with a reason** and re-entered;
   voided entries stay visible and are excluded from every total.
4. Stock purchases are entered by hand as an expense (category "Paper & stock purchase");
   the stock module does not create expenses. Salaries are an ordinary expense category.

**Report definitions (`finance/reports.py`, for a date range in Asia/Dhaka)**
| Figure | Definition |
|---|---|
| Sales (billed) | Σ total of active (non-cancelled) memos dated in range |
| Collected | Σ payments − Σ refunds with `paid_at` in range, also split by method |
| Other income | Σ non-void income entries dated in range, by category |
| Expenses | Σ non-void expense entries dated in range, by category |
| **Profit** | Sales + other income − expenses (is the business earning?) |
| **Net cash** | Collected + other income − expenses (where is the money?) |
| Outstanding due | Σ due of all active memos right now (not range-bound) |

Endpoints: `GET /reports/summary/?date_from&date_to` (defaults to current month) and
`GET /reports/daily/?date_from&date_to` (one row per day, max 366 days, for charts).

**The rows behind a figure (added 2026-12-29).** Every figure on the report screen (the cards,
each day's amounts, the totals row) opens `/dashboard/reports/details/?figure&from&to`, which lists
what the figure is made of, for that day or the whole range: `GET /reports/sales/` (memos, with
paid and due), `/reports/collections/` (payments and refunds, refunds negative, with memo,
customer and who took it), `/reports/other-income/` and `/reports/expenses/` (entries, voided left
out). Same range parameters, paginated, `reports.view`. Each list is read from the same queryset
its figure is summed from (`finance/reports.py`), so the rows always add up to the figure;
the page shows the figure itself from `/reports/summary/`.

**By category (added 2027-01-01).** Each line of "expenses by category" and "other income by
category" (`category_id`, `category`, `amount`) opens the details page with `&category=<id>`;
`/reports/expenses/` and `/reports/other-income/` take `?category=` and list only that category's
rows, which add up to the line's amount. The range can be changed on the details page.

**Expense screen (added 2027-01-01).** `/dashboard/expenses/` opens on today's expenses; the
date filters (or "All dates") show other days.

## 6a. Activity log (added 2026-12-29)

One page (`/dashboard/activity/`) where the owner reviews the day: who did what, when.
`GET /activity/?date_from&date_to&user&kind&memo_no` (dates default to today, newest first,
paginated) and `GET /activity/users/` (who can be picked in the filter); permission
`activity.view`, Owner only by default.

- **Nothing new is stored.** Every action already leaves a row with who and when, and the log is
  read from those rows (`core/activity.py`, one SQL UNION so paging stays in the database):
  memo created (`Invoice`), memo changed or cancelled (`InvoiceChange`, with each changed field
  old → new), payment and refund (`Payment`, with memo, customer, method, and the newer memo the
  money was taken on), expense and other income recorded (`Entry`), entry voided (`voided_at`,
  `voided_by`, reason) and stock moved (`StockMovement`). So it can't miss an action or disagree
  with the records, and it shows days from before it was built.
- A memo filter shows everything about that memo, including money taken on a newer memo that
  paid it off.
- Not in it: customer detail edits (no history is kept of them) and sign-ins.

## 7. Attendance

- `Employee`: name, mobile, designation, joined_on, is_active, optional `user` link
  (workers don't need a login).
- `Attendance`: employee, date, status (`present` / `absent` / `late` / `leave`), in_time, out_time, note.
  Unique per (employee, date).
- Screens: daily sheet (all active employees in one list, mark with keyboard, save once),
  monthly summary per employee.

## 8. Phases (each phase ends working, tested and demoable)

**Phase 0 — Foundation**
- Django project, settings split, Postgres via docker-compose, ruff/mypy/pytest configured.
- `core`: Organization, custom User, TenantModel, TenantViewSet, roles and ActionPermission,
  BusinessError handler, session login/logout/me endpoints.
- Frontend: Next.js static export + TS + Tailwind + shadcn, login page, app layout with
  permission-aware menu, API client with CSRF.
- Tests first: tenant scoping (cross-tenant 404), permission matrix, login.

**Phase 1 — Invoice v1** (the priority)
- Tests first for every rule in §4, including concurrent memo numbering.
- API, then screens, then print view.
- Dashboard tile: today's sales, today's collection, total due.

**Phase 2 — Finance** (expense, other income, income-vs-expense reports; §6)

**Phase 3 — Stock** · **Phase 4 — Attendance**

**Phase 5 — Reports & release**
- Due report, stock report, owner dashboard.
- Production settings, Docker image, deploy, backups.
- **Owner's own copies** (built 2026-12-26, ahead of the rest of this phase; decision 8):
  - *Memo download:* `GET /invoices/copies/?date_from&date_to` (both required, at most 366 days)
    returns the range's memos in full, oldest first, paginated. The screen `/print/invoices/`
    shows them one per page and the browser's print window saves them as one PDF, the same way
    a single memo is saved. No PDF library.
  - *Backup email:* `manage.py send_daily_exports` (cron once a day, `deploy/send-daily-exports.sh`)
    mails each active press one Excel file (`openpyxl`) with its own data for one period only:
    a Summary sheet (the §6 report figures for the period, from `finance/reports.summary`), then
    memos, memo lines, payments, customers, expenses, other income, stock items and stock
    movements, with money totals that leave out cancelled memos and voided entries
    (`core/exports.py`). The email body shows the same summary. The owner picks the period (`POST /backup-email/frequency/`):
    *daily* (default) sends that day's data every day; *weekly* sends the seven days up to
    Thursday, on Thursday (`WEEKLY_SEND_DAY`). A period's data is every row dated in it or
    entered or changed in it (`updated_at`), so a payment on an old memo or a cancellation
    shows up on the day it happened and nothing is repeated; the owner keeps every email.
    It goes only to the press's `backup_email`, and only after the code
    mailed to that address was typed in (`GET|POST /backup-email/`, `POST /backup-email/confirm/`).
    The owner can switch it off and on again without losing the confirmed address
    (`POST /backup-email/enabled/`); saving another address asks for a new code.
    Mail is sent through Mailgun's HTTP API (`django-anymail`; `MAILGUN_API_KEY`,
    `MAILGUN_DOMAIN`, `DEFAULT_FROM_EMAIL`, the same as Alap AI); without the key, mail is
    printed to the console.
  - Both need the permission `data.export`, which only Owner has by default.
  - These are copies to read. The system itself is restored from the database backup
    (`deploy/backup.sh`).

## 9. Decisions (answered 2026-12-13)

1. **Section** = the press's own department (Offset / Digital / Binding…), configurable per org.
2. **Memo number** is generated by the system: per-organization running number, never reset.
3. **Print**: A5 (changed from A4 on 2026-12-26 at the owner's request). Paper and margin are
   set once in `frontend/app/globals.css`; the layout is `MemoSheet`.
4. **Cancel after payment: allowed.** Cancelling a paid / partly paid memo records a refund of
   the full paid amount in the same transaction (Payment row with `kind=refund`). Needs a reason.
5. **UI language**: English and Bangla, switchable per user (remembered per computer); digits stay
   English. The memo prints in the language on screen. Django's own error messages are English.
6. **Tenants** are set up manually by the platform admin (Django admin + `create_organization`
   management command). No self-signup in v1.
7. **Basic accounting** added (2026-12-13): income vs expense, simple bookkeeping, no double-entry.
   Stock purchases are entered manually as expenses. Other income: yes. Daily cash book: not now.
   Salaries: an expense category (no payroll link).
8. **Owner's own copies of the data** (2026-12-26): a memo PDF download for any dates, and a daily
   email of everything as spreadsheet files. An owner only ever gets their own press's data; the
   whole-database backup stays with the platform admin.
9. **Editable public website** (2027-01-02, for the handover): the press changes its landing page
   from the dashboard (Website, `settings.manage`): site name, logo, phones, WhatsApp, every
   heading and line in English and Bangla, the top photos, product headings and products, services
   and machines, with uploaded photos. App `website`; one server shows one press's site
   (`SITE_ORGANIZATION_ID`, or the only press). Texts left blank keep the built-in wording; each
   press starts with the content the site had (`website/defaults.py`). The page is still a static
   export: it is built with that built-in content and loads the press's own from `GET /site/` in
   the browser. Photos live in a `media` Docker volume, backed up by `deploy/backup.sh`. The
   printed memo heading stays fixed (`MEMO_DETAILS`).
