import datetime
from decimal import Decimal

import pytest
import time_machine

from core.exceptions import BusinessError
from finance import services
from finance.models import Category, Entry, EntryKind
from finance.tests.factories import CategoryFactory

pytestmark = pytest.mark.django_db


@pytest.fixture
def rent(org):
    return CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")


@pytest.fixture
def scrap(org):
    return CategoryFactory(organization=org, kind=EntryKind.INCOME, name="Scrap sale")


def record(org, user, category, **kw):
    data = dict(kind=category.kind, category_id=category.id, amount=Decimal("1500"), method="cash")
    data.update(kw)
    return services.record_entry(org, user, **data)


def test_record_expense(org, owner, rent):
    entry = record(org, owner, rent, note=" May rent ")
    assert (entry.kind, entry.amount, entry.category, entry.note) == (
        EntryKind.EXPENSE,
        Decimal("1500"),
        rent,
        "May rent",
    )
    assert entry.created_by == owner and entry.organization == org
    assert entry.voided_at is None


def test_record_other_income(org, owner, scrap):
    entry = record(org, owner, scrap, amount=Decimal("80"))
    assert entry.kind == EntryKind.INCOME


def test_category_kind_must_match_entry_kind(org, owner, rent):
    with pytest.raises(BusinessError) as e:
        record(org, owner, rent, kind=EntryKind.INCOME)
    assert e.value.field == "category"


def test_category_of_other_org_is_rejected(org, other_org, owner):
    foreign = CategoryFactory(organization=other_org)
    with pytest.raises(BusinessError) as e:
        record(org, owner, foreign)
    assert e.value.field == "category"


def test_inactive_category_is_rejected(org, owner):
    with pytest.raises(BusinessError):
        record(org, owner, CategoryFactory(organization=org, is_active=False))


@pytest.mark.parametrize("amount", ["0", "-1"])
def test_amount_must_be_positive(org, owner, rent, amount):
    with pytest.raises(BusinessError) as e:
        record(org, owner, rent, amount=Decimal(amount))
    assert e.value.field == "amount"


@time_machine.travel(datetime.datetime(2026, 12, 13, 20, 0, tzinfo=datetime.UTC))
def test_date_defaults_to_dhaka_today_and_rejects_future(org, owner, rent):
    assert record(org, owner, rent).date == datetime.date(2026, 12, 14)
    with pytest.raises(BusinessError) as e:
        record(org, owner, rent, date=datetime.date(2026, 12, 15))
    assert e.value.field == "date"


def test_void_entry(org, owner, rent):
    entry = record(org, owner, rent)
    voided = services.void_entry(org, owner, entry.id, reason="Entered twice")
    assert voided.voided_at is not None
    assert (voided.voided_by, voided.void_reason) == (owner, "Entered twice")


def test_void_requires_reason_and_happens_once(org, owner, rent):
    entry = record(org, owner, rent)
    with pytest.raises(BusinessError) as e:
        services.void_entry(org, owner, entry.id, reason=" ")
    assert e.value.field == "reason"
    services.void_entry(org, owner, entry.id, reason="dup")
    with pytest.raises(BusinessError):
        services.void_entry(org, owner, entry.id, reason="again")


def test_void_other_org_entry_is_not_found(org, other_org, owner, make_user):
    stranger = make_user(organization=other_org)
    foreign = record(other_org, stranger, CategoryFactory(organization=other_org))
    with pytest.raises(Entry.DoesNotExist):
        services.void_entry(org, owner, foreign.id, reason="x")


def test_default_categories_are_seeded_once(org):
    services.create_default_categories(org)
    services.create_default_categories(org)  # idempotent
    names = set(Category.objects.filter(organization=org).values_list("kind", "name"))
    assert (EntryKind.EXPENSE, "Paper & stock purchase") in names
    assert (EntryKind.EXPENSE, "Salary") in names
    assert (EntryKind.INCOME, "Scrap sale") in names
    assert len(names) == Category.objects.filter(organization=org).count()
