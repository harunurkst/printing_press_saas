"""Paying one memo in installments, with a promised next date (docs/PLAN.md §4, rules 6 and 12)."""

import datetime
from decimal import Decimal

import pytest
import time_machine

from core.exceptions import BusinessError
from core.models import DefaultRole
from invoicing import services
from invoicing.models import Invoice
from invoicing.tests.factories import make_invoice

pytestmark = pytest.mark.django_db

INVOICES = "/api/v1/invoices/"
DAY_0 = datetime.datetime(2026, 1, 1, 6, tzinfo=datetime.UTC)


def day(n: int) -> datetime.datetime:
    return DAY_0 + datetime.timedelta(days=n)


def promised(n: int) -> datetime.date:
    return day(n).date()


def pay(org, user, invoice, amount, **kwargs):
    return services.add_payment(
        org, user, invoice.pk, amount=Decimal(amount), method="cash", **kwargs
    )


def changes(invoice):
    return [(c.old_date, c.new_date) for c in invoice.due_date_changes.all()]


def test_installments_until_fully_paid(api, org, owner):
    """The example from the requirement: 2,000 due, 1,000 after 10 days, 1,000 after 20 more."""
    with time_machine.travel(day(0), tick=False):
        memo = make_invoice(org, owner, total="2000", payment_due_date=promised(10))
    with time_machine.travel(day(10), tick=False):
        pay(org, owner, memo, "1000", next_due_date=promised(30))
        body = api(owner).get(f"{INVOICES}{memo.pk}/").data
        assert (body["due"], body["payment_status"]) == ("1000.00", "partial")
        assert body["payment_due_date"] == promised(30).isoformat()
    with time_machine.travel(day(30), tick=False):
        pay(org, owner, memo, "1000")
        body = api(owner).get(f"{INVOICES}{memo.pk}/").data

    assert (body["due"], body["payment_status"]) == ("0.00", "paid")
    assert [(p["amount"], p["paid_at"][:10], p["remaining_due"]) for p in body["payments"]] == [
        ("1000.00", "2026-01-11", "1000.00"),
        ("1000.00", "2026-01-31", "0.00"),
    ]
    [change] = body["due_date_changes"]
    assert (change["old_date"], change["new_date"], change["changed_by"]) == (
        "2026-01-11",
        "2026-01-31",
        owner.username,
    )


def test_payment_without_a_next_date_keeps_the_promised_one(org, owner):
    with time_machine.travel(day(0), tick=False):
        memo = make_invoice(org, owner, total="2000", payment_due_date=promised(10))
        pay(org, owner, memo, "500")
    memo.refresh_from_db()
    assert memo.payment_due_date == promised(10)
    assert changes(memo) == []


def test_clearing_the_memo_ignores_the_next_date(org, owner):
    with time_machine.travel(day(0), tick=False):
        memo = make_invoice(org, owner, total="2000")
        pay(org, owner, memo, "2000", next_due_date=promised(10))
    memo.refresh_from_db()
    assert memo.payment_due_date is None
    assert changes(memo) == []


def test_bad_next_date_rolls_the_payment_back(org, owner):
    with time_machine.travel(day(5), tick=False):
        memo = make_invoice(org, owner, total="2000")
        with pytest.raises(BusinessError) as error:
            pay(org, owner, memo, "500", next_due_date=promised(4))
    assert error.value.field == "next_due_date"
    assert memo.payments.count() == 0


def test_every_extension_is_kept_in_order(org, owner):
    with time_machine.travel(day(0), tick=False):
        memo = make_invoice(org, owner, total="2000")
        for n in (10, 20, 20):  # saving the same date again is not a change
            services.set_payment_due_date(org, owner, memo.pk, date=promised(n))
        services.set_payment_due_date(org, owner, memo.pk, date=None)
    assert changes(memo) == [
        (None, promised(10)),
        (promised(10), promised(20)),
        (promised(20), None),
    ]


def test_changing_the_date_in_the_edit_form_is_recorded_too(org, owner):
    with time_machine.travel(day(0), tick=False):
        memo = make_invoice(org, owner, total="2000", payment_due_date=promised(10))
        line = memo.items.get()
        services.update_invoice(
            org,
            owner,
            memo.pk,
            items=[services.ItemInput("Card", Decimal("1"), Decimal("2000"), line.section_id)],
            discount=Decimal("0"),
            date=memo.date,
            note="",
            payment_due_date=promised(15),
        )
    assert changes(memo) == [(promised(10), promised(15))]


def test_paid_or_cancelled_memos_take_no_new_date(org, owner):
    with time_machine.travel(day(0), tick=False):
        paid = make_invoice(org, owner, total="100", advance="100")
        cancelled = make_invoice(org, owner, total="100")
        services.cancel_invoice(org, owner, cancelled.pk, reason="Mistake")
        for memo in (paid, cancelled):
            with pytest.raises(BusinessError):
                services.set_payment_due_date(org, owner, memo.pk, date=promised(5))


def test_memo_history_includes_what_it_collected_for_older_memos(api, org, owner):
    old = make_invoice(org, owner, total="500")
    new = make_invoice(org, owner, total="1000")
    pay(org, owner, new, "700")

    rows = api(owner).get(f"{INVOICES}{new.pk}/").data["payments"]

    assert [(p["amount"], p["for_memo"], p["remaining_due"]) for p in rows] == [
        ("500.00", old.memo_no, None),
        ("200.00", None, "800.00"),
    ]


# --- endpoint: POST /invoices/{id}/payment-due-date/ ---------------------------------------------


@time_machine.travel(DAY_0, tick=False)
def test_set_due_date_endpoint(api, org, owner):
    memo = make_invoice(org, owner, total="100")
    url = f"{INVOICES}{memo.pk}/payment-due-date/"

    resp = api(owner).post(url, {"payment_due_date": "2026-01-20"}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["payment_due_date"] == "2026-01-20"
    assert len(resp.data["due_date_changes"]) == 1

    for bad in ({"payment_due_date": "2025-12-31"}, {"payment_due_date": "soon"}, {}):
        resp = api(owner).post(url, bad, format="json")
        assert resp.status_code == 400 and "payment_due_date" in resp.data


def test_set_due_date_needs_payment_permission(api, org, owner, make_user):
    memo = make_invoice(org, owner, total="100")
    staff = make_user(role=DefaultRole.STAFF, username="counter")
    resp = api(staff).post(
        f"{INVOICES}{memo.pk}/payment-due-date/", {"payment_due_date": None}, format="json"
    )
    assert resp.status_code == 403


def test_set_due_date_of_another_press_is_404(api, org, other_org, owner, make_user):
    foreign = make_invoice(other_org, make_user(organization=other_org, username="x"), total="100")
    resp = api(owner).post(
        f"{INVOICES}{foreign.pk}/payment-due-date/", {"payment_due_date": None}, format="json"
    )
    assert resp.status_code == 404
    assert Invoice.objects.get(pk=foreign.pk).due_date_changes.count() == 0


# --- the latest memo's payment date is the one that counts ------------------------------------


def latest_due_memo(api, user, memo):
    return api(user).get(f"{INVOICES}{memo.pk}/").data["latest_due_memo"]


@time_machine.travel(DAY_0, tick=False)  # the promised dates must stay in the future
def test_a_newer_unpaid_memo_takes_over_the_payment_date(api, org, owner):
    first = make_invoice(org, owner, total="500", payment_due_date=promised(365))
    assert latest_due_memo(api, owner, first) is None

    second = make_invoice(org, owner, total="1000", payment_due_date=promised(400))
    third = make_invoice(org, owner, total="200")
    make_invoice(org, owner, total="900", mobile="01811111111", name="Karim")  # someone else

    expected = {"id": third.pk, "memo_no": third.memo_no}
    assert latest_due_memo(api, owner, first) == expected
    assert latest_due_memo(api, owner, second) == expected
    assert latest_due_memo(api, owner, third) is None
    first.refresh_from_db()
    assert first.payment_due_date == promised(365)  # the old date stays on record


def test_the_date_returns_to_the_older_memo_when_the_newer_is_cancelled(api, org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000")
    services.cancel_invoice(org, owner, second.pk, reason="Mistake")

    assert latest_due_memo(api, owner, first) is None
