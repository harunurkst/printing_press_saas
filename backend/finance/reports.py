"""Income vs expense figures (definitions in docs/PLAN.md §6). Read-only, all derived from rows."""

from datetime import date as Date
from datetime import timedelta

from django.db.models import F, Sum
from django.db.models.functions import TruncDate

from core.models import Organization
from finance.models import Entry, EntryKind
from invoicing.models import ZERO, Invoice, InvoiceStatus, Payment, signed_amount
from invoicing.services import outstanding_due


def _sales(org: Organization):
    return Invoice.objects.filter(organization=org, status=InvoiceStatus.ACTIVE)


def _payments(org: Organization, date_from: Date, date_to: Date):
    # __date uses the active time zone (Asia/Dhaka), so a payment at 23:30 stays on its day.
    return Payment.objects.filter(
        organization=org, paid_at__date__gte=date_from, paid_at__date__lte=date_to
    )


def _entries(org: Organization, kind: str, date_from: Date, date_to: Date):
    return Entry.objects.filter(
        organization=org,
        kind=kind,
        voided_at__isnull=True,
        date__gte=date_from,
        date__lte=date_to,
    )


def _by_category(qs) -> list[dict]:
    rows = (
        qs.values("category__name")
        .annotate(amount=Sum("amount"))
        .order_by("-amount", "category__name")
    )
    return [{"category": r["category__name"], "amount": r["amount"]} for r in rows]


def summary(org: Organization, date_from: Date, date_to: Date) -> dict:
    sales = (
        _sales(org).filter(date__gte=date_from, date__lte=date_to).aggregate(s=Sum("total"))["s"]
        or ZERO
    )
    by_method_rows = (
        _payments(org, date_from, date_to)
        .values("method")
        .annotate(amount=Sum(signed_amount()))
        .order_by("method")
    )
    by_method = {r["method"]: r["amount"] for r in by_method_rows if r["amount"] != 0}
    collected = sum(by_method.values(), ZERO)
    incomes = _entries(org, EntryKind.INCOME, date_from, date_to)
    expenses = _entries(org, EntryKind.EXPENSE, date_from, date_to)
    other_income = incomes.aggregate(s=Sum("amount"))["s"] or ZERO
    expense_total = expenses.aggregate(s=Sum("amount"))["s"] or ZERO
    return {
        "date_from": date_from,
        "date_to": date_to,
        "sales": sales,
        "collected": collected,
        "collected_by_method": by_method,
        "other_income": other_income,
        "other_income_by_category": _by_category(incomes),
        "expenses": expense_total,
        "expenses_by_category": _by_category(expenses),
        "profit": sales + other_income - expense_total,
        "net_cash": collected + other_income - expense_total,
        "outstanding_due": outstanding_due(org),
    }


def daily(org: Organization, date_from: Date, date_to: Date) -> list[dict]:
    """One row per day in the range (empty days included), for charts and day-by-day review."""
    days = (date_to - date_from).days + 1
    rows = {
        date_from + timedelta(n): {
            "date": date_from + timedelta(n),
            "sales": ZERO,
            "collected": ZERO,
            "other_income": ZERO,
            "expenses": ZERO,
        }
        for n in range(days)
    }

    def add(column: str, qs, date_expr, amount_expr) -> None:
        for r in qs.annotate(d=date_expr).values("d").annotate(s=Sum(amount_expr)).order_by():
            rows[r["d"]][column] += r["s"]

    add(
        "sales",
        _sales(org).filter(date__gte=date_from, date__lte=date_to),
        F("date"),
        "total",
    )
    add("collected", _payments(org, date_from, date_to), TruncDate("paid_at"), signed_amount())
    for column, kind in (("other_income", EntryKind.INCOME), ("expenses", EntryKind.EXPENSE)):
        add(column, _entries(org, kind, date_from, date_to), F("date"), "amount")
    return list(rows.values())
