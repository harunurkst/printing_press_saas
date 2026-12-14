"""Expense / other-income rules. Every write to finance data goes through these functions."""

from datetime import date as Date
from decimal import Decimal

from django.db import transaction
from django.utils import timezone

from core.exceptions import BusinessError
from core.models import Organization, User
from finance.models import Category, Entry, EntryKind

DEFAULT_CATEGORIES = {
    EntryKind.EXPENSE: [
        "Paper & stock purchase",
        "Salary",
        "Rent",
        "Electricity",
        "Transport",
        "Maintenance",
        "Other",
    ],
    EntryKind.INCOME: ["Scrap sale", "Other"],
}


def create_default_categories(org: Organization) -> None:
    """Seed the starter categories for a new organization. Safe to run again."""
    for kind, names in DEFAULT_CATEGORIES.items():
        for name in names:
            Category.objects.get_or_create(organization=org, kind=kind, name=name)


@transaction.atomic
def record_entry(
    org: Organization,
    user: User,
    *,
    kind: str,
    category_id: int,
    amount: Decimal,
    method: str,
    date: Date | None = None,
    note: str = "",
) -> Entry:
    category = Category.objects.filter(
        organization=org, pk=category_id, kind=kind, is_active=True
    ).first()
    if category is None:
        raise BusinessError("Choose a valid category.", field="category")
    if amount <= 0:
        raise BusinessError("Amount must be more than 0.", field="amount")
    date = date or timezone.localdate()
    if date > timezone.localdate():
        raise BusinessError("Date cannot be in the future.", field="date")
    return Entry.objects.create(
        organization=org,
        created_by=user,
        kind=kind,
        category=category,
        amount=amount,
        method=method,
        date=date,
        note=note.strip(),
    )


@transaction.atomic
def void_entry(org: Organization, user: User, entry_id: int, *, reason: str) -> Entry:
    entry = Entry.objects.select_for_update().get(organization=org, pk=entry_id)
    if entry.voided_at is not None:
        raise BusinessError("This entry is already void.")
    reason = reason.strip()
    if not reason:
        raise BusinessError("Enter a reason for voiding.", field="reason")
    entry.voided_at = timezone.now()
    entry.voided_by = user
    entry.void_reason = reason
    entry.save(update_fields=["voided_at", "voided_by", "void_reason", "updated_at"])
    return entry
