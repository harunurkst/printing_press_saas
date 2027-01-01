"""The rows behind each report figure: they must always add up to the figure itself."""

import datetime
from decimal import Decimal

import pytest
import time_machine

from core.models import DefaultRole
from finance import services
from finance.models import EntryKind
from finance.tests.factories import CategoryFactory
from invoicing import services as invoicing
from invoicing.tests.factories import SectionFactory, make_invoice

pytestmark = pytest.mark.django_db

REPORTS = "/api/v1/reports/"
D1, D2 = datetime.date(2026, 12, 1), datetime.date(2026, 12, 2)
DAY2 = {"date_from": "2026-12-02", "date_to": "2026-12-02"}


def at(day: datetime.date, hour: int = 11):
    """Travel to a Dhaka-local time on `day` (Dhaka is UTC+6)."""
    return time_machine.travel(
        datetime.datetime(day.year, day.month, day.day, hour - 6, 0, tzinfo=datetime.UTC),
        tick=False,
    )


def record(org, user, category, amount):
    return services.record_entry(
        org,
        user,
        kind=category.kind,
        category_id=category.id,
        amount=Decimal(amount),
        method="cash",
    )


@pytest.fixture
def day2(org, owner):
    """Day 1: an old memo with a due. Day 2: the kinds of rows each figure must count or skip."""
    section = SectionFactory(organization=org)
    rent = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")
    scrap = CategoryFactory(organization=org, kind=EntryKind.INCOME, name="Scrap sale")
    with at(D1):
        old = make_invoice(org, owner, total="1000", advance="400", section=section)
    with at(D2):
        # Taken on a new memo of the same customer: pays the old memo's 600 first.
        new = make_invoice(org, owner, total="500", advance="700", section=section)
        gone = make_invoice(
            org, owner, total="200", advance="200", mobile="01912345678", section=section
        )
        invoicing.cancel_invoice(org, owner, gone.id, reason="dup", refund_method="cash")
        record(org, owner, rent, "150")
        mistake = record(org, owner, rent, "50")
        services.void_entry(org, owner, mistake.id, reason="typo")
        record(org, owner, scrap, "80")
    return {"old": old, "new": new, "gone": gone}


def total(rows) -> Decimal:
    return sum((Decimal(r["amount"] if "amount" in r else r["total"]) for r in rows), Decimal(0))


def test_rows_add_up_to_each_figure(api, owner, day2):
    client = api(owner)
    summary = client.get(f"{REPORTS}summary/", DAY2).data
    for path, figure in [
        ("sales", "sales"),
        ("collections", "collected"),
        ("other-income", "other_income"),
        ("expenses", "expenses"),
    ]:
        resp = client.get(f"{REPORTS}{path}/", DAY2)
        assert resp.status_code == 200, (path, resp.data)
        assert total(resp.data["results"]) == Decimal(summary[figure]), path


def test_sales_lists_active_memos_of_the_day(api, owner, day2):
    rows = api(owner).get(f"{REPORTS}sales/", DAY2).data["results"]
    assert [r["memo_no"] for r in rows] == [day2["new"].memo_no]  # not the cancelled one
    row = rows[0]
    assert (row["customer_name"], row["total"], row["paid"], row["due"]) == (
        "Rahim",
        "500.00",
        "100.00",
        "400.00",
    )
    assert row["created_by"] == owner.username


def test_collections_show_memo_customer_and_refunds(api, owner, day2):
    rows = api(owner).get(f"{REPORTS}collections/", DAY2).data["results"]
    old, new, gone = day2["old"], day2["new"], day2["gone"]
    got = [(r["kind"], r["amount"], r["memo"]["memo_no"], r["collected_on"]) for r in rows]
    assert got == [
        ("payment", "600.00", old.memo_no, {"id": new.id, "memo_no": new.memo_no}),
        ("payment", "100.00", new.memo_no, None),
        ("payment", "200.00", gone.memo_no, None),
        ("refund", "-200.00", gone.memo_no, None),
    ]
    assert rows[0]["customer_name"] == "Rahim"
    assert rows[0]["customer_mobile"] == "01712345678"
    assert rows[0]["received_by"] == owner.username


def test_entry_lists_leave_out_voided(api, owner, day2):
    client = api(owner)
    expenses = client.get(f"{REPORTS}expenses/", DAY2).data["results"]
    assert [(r["category"]["name"], r["amount"]) for r in expenses] == [("Rent", "150.00")]
    incomes = client.get(f"{REPORTS}other-income/", DAY2).data["results"]
    assert [(r["category"]["name"], r["amount"]) for r in incomes] == [("Scrap sale", "80.00")]


def test_rows_follow_the_date_range(api, owner, day2):
    client = api(owner)
    day1 = {"date_from": "2026-12-01", "date_to": "2026-12-01"}
    assert [r["memo_no"] for r in client.get(f"{REPORTS}sales/", day1).data["results"]] == [
        day2["old"].memo_no
    ]
    assert [r["amount"] for r in client.get(f"{REPORTS}collections/", day1).data["results"]] == [
        "400.00"
    ]
    both = {"date_from": "2026-12-01", "date_to": "2026-12-02"}
    assert client.get(f"{REPORTS}sales/", both).data["count"] == 2


@pytest.mark.parametrize("path", ["sales", "collections", "other-income", "expenses"])
def test_bad_range_is_rejected(api, owner, path):
    resp = api(owner).get(f"{REPORTS}{path}/", {"date_from": "2026-12-10", "date_to": "2026-12-01"})
    assert resp.status_code == 400
    assert "date_to" in resp.data


@pytest.mark.parametrize("path", ["sales", "collections", "other-income", "expenses"])
def test_needs_reports_permission(api, make_user, path):
    assert api(make_user(DefaultRole.STAFF)).get(f"{REPORTS}{path}/", DAY2).status_code == 403


@pytest.mark.parametrize("path", ["sales", "collections", "other-income", "expenses"])
def test_other_press_rows_are_never_listed(api, owner, other_org, make_user, day2, path):
    stranger = make_user(organization=other_org)
    resp = api(stranger).get(f"{REPORTS}{path}/", DAY2)
    assert resp.status_code == 200
    assert resp.data["count"] == 0


def test_a_category_line_opens_its_own_rows(api, org, owner, day2):
    paper = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Paper")
    with at(D2):
        record(org, owner, paper, "30")
        record(org, owner, paper, "45")
    client = api(owner)
    lines = client.get(f"{REPORTS}summary/", DAY2).data["expenses_by_category"]
    assert [line["category"] for line in lines] == ["Rent", "Paper"]
    for line in lines:
        resp = client.get(f"{REPORTS}expenses/", {**DAY2, "category": line["category_id"]})
        rows = resp.data["results"]
        assert {r["category"]["name"] for r in rows} == {line["category"]}
        assert total(rows) == Decimal(line["amount"])  # voided Rent 50 left out here too


def test_category_filter_is_checked_and_stays_in_the_press(api, owner, other_org, make_user, day2):
    client = api(owner)
    assert client.get(f"{REPORTS}expenses/", {**DAY2, "category": "rent"}).status_code == 400
    theirs = CategoryFactory(organization=other_org, kind=EntryKind.EXPENSE, name="Rent")
    stranger = make_user(organization=other_org)
    with at(D2):
        record(other_org, stranger, theirs, "999")
    resp = client.get(f"{REPORTS}expenses/", {**DAY2, "category": theirs.id})
    assert (resp.status_code, resp.data["count"]) == (200, 0)
