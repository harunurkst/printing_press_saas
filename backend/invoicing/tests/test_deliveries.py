"""Owner's delivery reminders: memos whose promised delivery date has come or is close
(docs/PLAN.md §4, rule 18)."""

import datetime

import pytest
import time_machine

from core.models import DefaultRole
from invoicing import services
from invoicing.models import OrderStatus
from invoicing.tests.factories import make_invoice

DELIVERIES = "/api/v1/invoices/deliveries/"
TODAY = datetime.date(2026, 1, 20)

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _fixed_day():
    with time_machine.travel(datetime.datetime(2026, 1, 20, 6, tzinfo=datetime.UTC), tick=False):
        yield


def memo(org, user, days, **kwargs):
    """A memo from 10 Jan promised for delivery `days` from today (None = no date)."""
    promised = None if days is None else TODAY + datetime.timedelta(days=days)
    return make_invoice(
        org, user, date=datetime.date(2026, 1, 10), delivery_date=promised, **kwargs
    )


def listed(org, **kwargs):
    return [m.memo_no for m in services.delivery_reminders(org, **kwargs)]


def test_overdue_today_and_the_next_three_days_are_listed_by_date(org, owner):
    rows = {days: memo(org, owner, days).memo_no for days in (3, 0, -2, 4, None)}
    assert listed(org) == [rows[-2], rows[0], rows[3]]


def test_delivered_and_cancelled_memos_are_left_out(org, owner):
    delivered = memo(org, owner, -1)
    services.set_order_status(org, owner, delivered.pk, status=OrderStatus.DELIVERED)
    cancelled = memo(org, owner, -1)
    services.cancel_invoice(org, owner, cancelled.pk, reason="Mistake")
    ready = memo(org, owner, -1)
    services.set_order_status(org, owner, ready.pk, status=OrderStatus.READY)

    assert listed(org) == [ready.memo_no]


def test_a_date_range_replaces_the_three_day_window(org, owner):
    rows = {days: memo(org, owner, days).memo_no for days in (-9, -2, 5, 10)}
    day = lambda n: TODAY + datetime.timedelta(days=n)  # noqa: E731

    assert listed(org, date_from=day(-3), date_to=day(7)) == [rows[-2], rows[5]]
    assert listed(org, date_from=day(0)) == [rows[5], rows[10]]
    assert listed(org, date_to=day(-5)) == [rows[-9]]


def test_a_status_shows_only_that_stage_delivered_included(org, owner):
    working = memo(org, owner, 1)
    services.set_order_status(org, owner, working.pk, status=OrderStatus.WORKING)
    delivered = memo(org, owner, -1)
    services.set_order_status(org, owner, delivered.pk, status=OrderStatus.DELIVERED)
    memo(org, owner, 0)  # pending

    assert listed(org, order_status=OrderStatus.WORKING) == [working.memo_no]
    assert listed(org, order_status=OrderStatus.DELIVERED) == [delivered.memo_no]


# --- endpoint -----------------------------------------------------------------------------------


def test_deliveries_endpoint(api, org, other_org, owner, make_user):
    mine = memo(org, owner, -1, assigned_to="Jamal")
    memo(other_org, make_user(organization=other_org, username="x"), -1)

    body = api(owner).get(DELIVERIES).data
    assert body["count"] == 1
    assert body["results"] == [
        {
            "id": mine.pk,
            "memo_no": mine.memo_no,
            "date": "2026-01-10",
            "customer_id": mine.customer_id,
            "customer_name": "Rahim",
            "customer_mobile": "01712345678",
            "delivery_date": "2026-01-19",
            "order_status": "pending",
            "assigned_to": "Jamal",
        }
    ]
    body = api(owner).get(DELIVERIES, {"date_from": "2026-01-19", "order_status": "ready"}).data
    assert body["count"] == 0


@pytest.mark.parametrize(
    "params",
    [
        {"order_status": "lost"},
        {"date_from": "2026-01-20", "date_to": "2026-01-19"},
        {"date_from": "yesterday"},
    ],
)
def test_deliveries_reject_bad_filters(api, owner, params):
    assert api(owner).get(DELIVERIES, params).status_code == 400


@pytest.mark.parametrize("role", [r for r in DefaultRole.values if r != DefaultRole.OWNER])
def test_only_the_owner_sees_deliveries(api, make_user, role):
    assert api(make_user(role=role, username="someone")).get(DELIVERIES).status_code == 403


def test_deliveries_do_not_query_per_row(api, org, owner, django_assert_max_num_queries):
    for _ in range(8):
        memo(org, owner, 0)
    client = api(owner)
    # session, user, press, role, count, list
    with django_assert_max_num_queries(6):
        assert client.get(DELIVERIES).data["count"] == 8
