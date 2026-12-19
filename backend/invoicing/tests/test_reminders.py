"""Owner's payment reminders: one per customer, from their latest unpaid memo
(docs/PLAN.md §4, rule 15)."""

import datetime
from decimal import Decimal

import pytest
import time_machine

from core.models import DefaultRole
from invoicing import services
from invoicing.tests.factories import make_invoice

REMINDERS = "/api/v1/invoices/reminders/"
TODAY = datetime.date(2026, 1, 20)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _fixed_day():
    with time_machine.travel(datetime.datetime(2026, 1, 20, 6, tzinfo=datetime.UTC), tick=False):
        yield


def memo(org, user, days, *, total="1000", **kwargs):
    """A memo from 10 Jan whose payment is promised `days` from today (None = no date)."""
    promised = None if days is None else TODAY + datetime.timedelta(days=days)
    return make_invoice(
        org,
        user,
        total=total,
        date=datetime.date(2026, 1, 10),
        payment_due_date=promised,
        **kwargs,
    )


def reminded(org, **kwargs):
    return [(m.memo_no, m.customer_due) for m in services.payment_reminders(org, **kwargs)]


def test_only_the_latest_memo_reminds_with_the_whole_due(org, owner):
    memo(org, owner, -5, total="500")  # overdue, but replaced by the next memo
    second = memo(org, owner, 0, total="1000")

    assert reminded(org) == [(second.memo_no, Decimal("1500"))]


def test_an_old_overdue_date_is_silent_until_the_latest_date_comes(org, owner):
    memo(org, owner, -5)
    memo(org, owner, 10)

    assert reminded(org) == []


def test_overdue_today_and_the_next_three_days_are_listed_by_date(org, owner):
    rows = {
        days: memo(org, owner, days, mobile=f"0171000000{i}").memo_no
        for i, days in enumerate((3, 0, -2, 4))
    }
    assert [no for no, _ in reminded(org)] == [rows[-2], rows[0], rows[3]]


def test_a_latest_memo_without_a_date_is_listed_separately(org, owner):
    memo(org, owner, -5, total="500")
    second = memo(org, owner, None, total="1000")

    assert reminded(org) == []
    assert reminded(org, no_date=True) == [(second.memo_no, Decimal("1500"))]


def test_reminder_returns_to_the_older_memo_when_the_latest_is_cancelled(org, owner):
    first = memo(org, owner, -5, total="500")
    second = memo(org, owner, 10)
    services.cancel_invoice(org, owner, second.pk, reason="Mistake")

    assert reminded(org) == [(first.memo_no, Decimal("500"))]


def test_moving_the_date_or_paying_in_full_stops_the_reminder(org, owner):
    a = memo(org, owner, 0)
    services.set_payment_due_date(org, owner, a.pk, date=TODAY + datetime.timedelta(days=20))
    b = memo(org, owner, 0, mobile="01811111111", name="Karim")
    services.add_payment(org, owner, b.pk, amount=Decimal("1000"), method="cash")

    assert reminded(org) == []


def test_part_payment_keeps_the_reminder_with_what_is_left(org, owner):
    memo(org, owner, -5, total="500")
    second = memo(org, owner, 0, total="1000")
    services.add_payment(org, owner, second.pk, amount=Decimal("700"), method="cash")

    assert reminded(org) == [(second.memo_no, Decimal("800"))]


# --- endpoint -----------------------------------------------------------------------------------


def test_reminders_endpoint(api, org, other_org, owner, make_user):
    mine = memo(org, owner, -1)
    undated = memo(org, owner, None, mobile="01811111111", name="Karim")
    memo(other_org, make_user(organization=other_org, username="x"), -1)

    body = api(owner).get(REMINDERS).data
    assert body["count"] == 1
    assert body["results"] == [
        {
            "id": mine.pk,
            "memo_no": mine.memo_no,
            "customer_id": mine.customer_id,
            "customer_name": "Rahim",
            "customer_mobile": "01712345678",
            "payment_due_date": "2026-01-19",
            "customer_due": "1000.00",
            "order_status": "pending",
        }
    ]
    body = api(owner).get(REMINDERS, {"no_date": "true"}).data
    assert [r["id"] for r in body["results"]] == [undated.pk]
    assert api(owner).get(REMINDERS, {"no_date": "maybe"}).status_code == 400


@pytest.mark.parametrize("role", [r for r in DefaultRole.values if r != DefaultRole.OWNER])
def test_only_the_owner_sees_reminders(api, make_user, role):
    assert api(make_user(role=role, username="someone")).get(REMINDERS).status_code == 403


def test_reminders_do_not_query_per_row(api, org, owner, django_assert_max_num_queries):
    for i in range(8):
        memo(org, owner, 0, mobile=f"0171000000{i}")
    client = api(owner)
    # session, user, press, role, count, list
    with django_assert_max_num_queries(6):
        assert client.get(REMINDERS).data["count"] == 8
