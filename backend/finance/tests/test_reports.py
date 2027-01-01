"""Income vs expense figures. One realistic scenario, checked figure by figure."""

import datetime
from decimal import Decimal

import pytest
import time_machine

from finance import reports, services
from finance.models import EntryKind
from finance.tests.factories import CategoryFactory
from invoicing import services as invoicing
from invoicing.tests.factories import SectionFactory, make_invoice

pytestmark = pytest.mark.django_db

D1, D2, D3 = (datetime.date(2026, 12, d) for d in (1, 2, 3))


def at(day: datetime.date, hour: int = 11):
    """Travel to a Dhaka-local time on `day` (Dhaka is UTC+6)."""
    return time_machine.travel(
        datetime.datetime(day.year, day.month, day.day, hour - 6, 0, tzinfo=datetime.UTC),
        tick=False,
    )


@pytest.fixture
def scenario(org, owner, other_org, make_user):
    section = SectionFactory(organization=org)
    rent = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")
    paper = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Paper")
    scrap = CategoryFactory(organization=org, kind=EntryKind.INCOME, name="Scrap sale")

    def expense(cat, amount, **kw):
        return services.record_entry(
            org,
            owner,
            kind=cat.kind,
            category_id=cat.id,
            amount=Decimal(amount),
            method="cash",
            **kw,
        )

    with at(D1):
        a = make_invoice(org, owner, total="1000", advance="400", section=section)
    with at(D2):
        invoicing.add_payment(org, owner, a.id, amount=Decimal("300"), method="bkash")
        make_invoice(org, owner, total="500", mobile="01812345678", section=section)
        c = make_invoice(
            org, owner, total="200", advance="200", mobile="01912345678", section=section
        )
        invoicing.cancel_invoice(org, owner, c.id, reason="dup", refund_method="cash")
    with at(D3):
        expense(rent, "150")
        expense(paper, "70")
        mistake = expense(rent, "50")
        services.void_entry(org, owner, mistake.id, reason="typo")
        expense(scrap, "80")
        # 23:30 Dhaka on D3 is still D3 locally (17:30 UTC) and must count on D3.
    with at(D3, hour=23):
        invoicing.add_payment(org, owner, a.id, amount=Decimal("10"), method="cash")

    # Noise from another tenant must never appear.
    stranger = make_user(organization=other_org)
    with at(D2):
        make_invoice(other_org, stranger, total="9999", advance="9999")
    return org


def test_summary_figures(scenario):
    s = reports.summary(scenario, D1, D3)
    assert s["sales"] == Decimal("1500")  # 1000 + 500; cancelled memo excluded
    assert s["collected"] == Decimal("710")  # 400 + 300 + 200 - 200 refund + 10
    assert s["collected_by_method"] == {"cash": Decimal("410"), "bkash": Decimal("300")}
    assert s["other_income"] == Decimal("80")
    by_name = lambda rows: [(r["category"], r["amount"]) for r in rows]  # noqa: E731
    assert by_name(s["other_income_by_category"]) == [("Scrap sale", Decimal("80"))]
    assert s["expenses"] == Decimal("220")  # voided 50 excluded
    assert by_name(s["expenses_by_category"]) == [
        ("Rent", Decimal("150")),
        ("Paper", Decimal("70")),
    ]
    assert s["profit"] == Decimal("1360")  # 1500 + 80 - 220
    assert s["net_cash"] == Decimal("570")  # 710 + 80 - 220
    assert s["outstanding_due"] == Decimal("790")  # memo A: 1000 - 710 = 290, memo B: 500


def test_summary_respects_date_range(scenario):
    s = reports.summary(scenario, D2, D2)
    assert s["sales"] == Decimal("500")
    assert s["collected"] == Decimal("300")  # 300 + 200 - 200
    assert s["expenses"] == Decimal("0")
    assert s["profit"] == Decimal("500")
    assert s["outstanding_due"] == Decimal("790")  # always "as of now"


def test_daily_rows_cover_every_day_including_empty_ones(scenario):
    rows = reports.daily(scenario, D1, datetime.date(2026, 12, 4))
    assert [r["date"] for r in rows] == [D1, D2, D3, datetime.date(2026, 12, 4)]
    assert rows[0] == {
        "date": D1,
        "sales": Decimal("1000"),
        "collected": Decimal("400"),
        "other_income": Decimal("0"),
        "expenses": Decimal("0"),
    }
    assert rows[2]["collected"] == Decimal("10")  # the 23:00 Dhaka payment stays on D3
    assert (rows[2]["expenses"], rows[2]["other_income"]) == (Decimal("220"), Decimal("80"))
    assert rows[3]["sales"] == Decimal("0")


def test_empty_org_reports_zeroes(org):
    s = reports.summary(org, D1, D3)
    assert s["sales"] == s["profit"] == s["outstanding_due"] == Decimal("0")
    assert s["collected_by_method"] == {}
