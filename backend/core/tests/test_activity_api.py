"""The owner's activity log: every action of the day, from the rows the actions left behind."""

import datetime
from decimal import Decimal

import pytest
import time_machine

from core.models import DefaultRole
from finance import services as finance
from finance.models import EntryKind
from finance.tests.factories import CategoryFactory
from inventory import services as inventory
from inventory.tests.factories import StockItemFactory
from invoicing import services as invoicing
from invoicing.tests.factories import SectionFactory, make_invoice

pytestmark = pytest.mark.django_db

ACTIVITY = "/api/v1/activity/"
DAY = datetime.date(2026, 12, 20)
TODAY = {"date_from": "2026-12-20", "date_to": "2026-12-20"}


def at(day: datetime.date, hour: int):
    """Travel to a Dhaka-local time on `day` (Dhaka is UTC+6)."""
    return time_machine.travel(
        datetime.datetime(day.year, day.month, day.day, hour - 6, 0, tzinfo=datetime.UTC),
        tick=False,
    )


@pytest.fixture
def clerk(make_user):
    return make_user(DefaultRole.ACCOUNTANT, username="clerk")


@pytest.fixture
def day(org, owner, clerk):
    """One working day: each hour a different kind of action."""
    section = SectionFactory(organization=org)
    rent = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")
    paper = StockItemFactory(organization=org, name="Art paper")
    with at(DAY - datetime.timedelta(days=1), 10):
        old = make_invoice(org, owner, total="300", section=section)  # yesterday: not listed
    with at(DAY, 9):
        memo = make_invoice(org, clerk, total="1000", section=section)
    with at(DAY, 10):
        # Oldest due first: 300 clears yesterday's memo, 200 goes on this one.
        invoicing.add_payment(org, clerk, memo.id, amount=Decimal("500"), method="bkash")
    with at(DAY, 11):
        invoicing.set_order_status(org, owner, memo.id, status="ready")
    with at(DAY, 12):
        gone = make_invoice(org, owner, total="200", mobile="01912345678", section=section)
    with at(DAY, 13):
        invoicing.cancel_invoice(org, owner, gone.id, reason="duplicate")
    with at(DAY, 14):
        rent_entry = finance.record_entry(
            org,
            clerk,
            kind=EntryKind.EXPENSE,
            category_id=rent.id,
            amount=Decimal("150"),
            method="cash",
        )
    with at(DAY, 15):
        finance.void_entry(org, owner, rent_entry.id, reason="typed twice")
    with at(DAY, 16):
        inventory.record_stock_in(org, clerk, paper.id, quantity=Decimal("5"), note="from Babu")
    return {"old": old, "memo": memo, "gone": gone}


def kinds(resp) -> list[str]:
    assert resp.status_code == 200, resp.data
    return [r["kind"] for r in resp.data["results"]]


def test_lists_the_days_actions_newest_first(api, owner, day):
    assert kinds(api(owner).get(ACTIVITY, TODAY)) == [
        "stock",
        "entry_voided",
        "expense",
        "memo_cancelled",
        "memo_created",
        "memo_changed",
        "payment",
        "payment",
        "memo_created",
    ]


def test_rows_say_who_what_and_for_which_memo(api, owner, clerk, day):
    results = api(owner).get(ACTIVITY, TODAY).data["results"]
    rows = {r["kind"]: r for r in results}
    old, memo = day["old"], day["memo"]

    here, cleared = [r for r in results if r["kind"] == "payment"]
    assert here["user"] == "clerk"
    assert here["at"] == "2026-12-20T10:00:00+06:00"
    assert (here["memo"], here["collected_on"]) == ({"id": memo.id, "memo_no": memo.memo_no}, None)
    assert (here["customer_name"], here["amount"], here["method"]) == ("Rahim", "200.00", "bkash")
    assert (cleared["memo"]["memo_no"], cleared["amount"]) == (old.memo_no, "300.00")
    assert cleared["collected_on"] == {"id": memo.id, "memo_no": memo.memo_no}

    change = rows["memo_changed"]
    assert change["user"] == owner.username
    assert {"field": "order_status", "old": "pending", "new": "ready"} in change["changes"]

    cancel = rows["memo_cancelled"]
    assert cancel["memo"]["memo_no"] == day["gone"].memo_no
    assert {"field": "cancel_reason", "old": "", "new": "duplicate"} in cancel["changes"]

    assert (rows["expense"]["description"], rows["expense"]["amount"]) == ("Rent", "150.00")
    voided = rows["entry_voided"]
    assert (voided["user"], voided["entry_kind"], voided["note"]) == (
        owner.username,
        "expense",
        "typed twice",
    )
    stock = rows["stock"]
    assert (stock["description"], stock["stock_type"], stock["quantity"], stock["unit"]) == (
        "Art paper",
        "in",
        "5.000",
        "ream",
    )


def test_memo_filter_shows_everything_about_that_memo(api, owner, day):
    old, memo = day["old"], day["memo"]
    resp = api(owner).get(ACTIVITY, {**TODAY, "memo_no": memo.memo_no})
    assert kinds(resp) == ["memo_changed", "payment", "payment", "memo_created"]
    # The 300 taken on this memo cleared the older memo; it shows under both memos.
    week = {"date_from": "2026-12-19", "date_to": "2026-12-20"}
    old_rows = api(owner).get(ACTIVITY, {**week, "memo_no": old.memo_no}).data["results"]
    assert [(r["kind"], r["amount"]) for r in old_rows] == [
        ("payment", "300.00"),
        ("memo_created", "300.00"),
    ]
    assert old_rows[0]["collected_on"] == {"id": memo.id, "memo_no": memo.memo_no}


def test_user_and_kind_filters(api, owner, clerk, day):
    client = api(owner)
    assert kinds(client.get(ACTIVITY, {**TODAY, "user": clerk.id})) == [
        "stock",
        "expense",
        "payment",
        "payment",
        "memo_created",
    ]
    assert kinds(client.get(ACTIVITY, {**TODAY, "kind": "memo_created"})) == [
        "memo_created",
        "memo_created",
    ]
    assert kinds(client.get(ACTIVITY, {**TODAY, "kind": "memo_changed"})) == ["memo_changed"]
    assert kinds(client.get(ACTIVITY, {**TODAY, "kind": "memo_cancelled"})) == ["memo_cancelled"]
    assert kinds(client.get(ACTIVITY, {**TODAY, "kind": "payment"})) == ["payment", "payment"]
    assert kinds(client.get(ACTIVITY, {**TODAY, "kind": "refund"})) == []
    # A memo and a kind that never meet: nothing, not an error.
    assert kinds(client.get(ACTIVITY, {**TODAY, "kind": "stock", "memo_no": 1})) == []


def test_dates_default_to_today(api, owner, day):
    with at(DAY, 18):
        resp = api(owner).get(ACTIVITY)
    assert resp.data["count"] == 9
    with at(DAY + datetime.timedelta(days=1), 9):
        assert api(owner).get(ACTIVITY).data["count"] == 0


def test_date_range_spans_days(api, owner, day):
    week = {"date_from": "2026-12-19", "date_to": "2026-12-20"}
    assert api(owner).get(ACTIVITY, week).data["count"] == 10  # plus yesterday's memo


@pytest.mark.parametrize(
    "params",
    [
        {"date_from": "2026-12-20", "date_to": "2026-12-01"},
        {"date_from": "not a date"},
        {"kind": "everything"},
        {"user": "x"},
        {"memo_no": "0"},
    ],
)
def test_bad_filters_are_rejected(api, owner, params):
    assert api(owner).get(ACTIVITY, params).status_code == 400


@pytest.mark.parametrize("role", [DefaultRole.MANAGER, DefaultRole.ACCOUNTANT, DefaultRole.STAFF])
def test_only_owner_sees_activity_by_default(api, make_user, role):
    client = api(make_user(role))
    assert client.get(ACTIVITY).status_code == 403
    assert client.get(f"{ACTIVITY}users/").status_code == 403


def test_other_press_activity_is_never_shown(api, owner, other_org, make_user, day):
    stranger = make_user(organization=other_org)
    client = api(stranger)
    assert client.get(ACTIVITY, TODAY).data["count"] == 0
    assert client.get(ACTIVITY, {**TODAY, "user": owner.id}).data["count"] == 0
    assert client.get(ACTIVITY, {**TODAY, "memo_no": day["memo"].memo_no}).data["count"] == 0
    # ...and the owner's own filter by the stranger finds nothing of theirs either.
    assert api(owner).get(ACTIVITY, {**TODAY, "user": stranger.id}).data["count"] == 0


def test_users_filter_lists_only_this_press(api, owner, clerk, other_org, make_user):
    make_user(organization=other_org, username="stranger")
    resp = api(owner).get(f"{ACTIVITY}users/")
    assert resp.status_code == 200
    assert [u["username"] for u in resp.data["results"]] == sorted(["clerk", owner.username])


def test_pages(api, owner, day):
    resp = api(owner).get(ACTIVITY, {**TODAY, "page": 2})
    assert resp.status_code == 404  # 9 rows fit one page of 50
    assert api(owner).get(ACTIVITY, TODAY).data["next"] is None
