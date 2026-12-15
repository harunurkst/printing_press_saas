"""A customer's unpaid memos are carried onto their next memo (docs/PLAN.md §4, rule 10)."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from core.exceptions import BusinessError
from finance import reports
from invoicing import services
from invoicing.models import Invoice, Payment, PaymentKind
from invoicing.tests.factories import make_invoice

pytestmark = pytest.mark.django_db


def due(invoice) -> Decimal:
    return Invoice.objects.with_balance().get(pk=invoice.pk).due


def carried(invoice):
    """(memo_no, amount brought onto `invoice`, still unpaid) for each older memo."""
    fresh = Invoice.objects.get(pk=invoice.pk)
    return [(m.memo_no, m.carried, m.due) for m in services.previous_memos(fresh)]


def pay(org, user, invoice, amount):
    services.add_payment(org, user, invoice.pk, amount=Decimal(amount), method="cash")


def test_new_memo_carries_older_dues_without_changing_its_own_total(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000")

    assert second.total == Decimal("1000")
    assert carried(second) == [(first.memo_no, Decimal("500"), Decimal("500"))]


def test_the_same_money_is_never_billed_twice(org, owner):
    make_invoice(org, owner, total="500")
    make_invoice(org, owner, total="1000")
    make_invoice(org, owner, total="200")

    assert services.outstanding_due(org) == Decimal("1700")


def test_advance_pays_the_oldest_memo_first(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="700")

    assert (due(first), due(second)) == (Decimal("0"), Decimal("800"))
    # The memo still adds up: 500 previous + 1000 - 700 received = 800.
    assert carried(second) == [(first.memo_no, Decimal("500"), Decimal("0"))]


def test_remaining_due_reaches_the_third_memo_with_its_reference(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="700")
    third = make_invoice(org, owner, total="300")

    assert due(first) == 0
    assert carried(third) == [(second.memo_no, Decimal("800"), Decimal("800"))]


def test_fully_paid_dues_are_not_carried(org, owner):
    make_invoice(org, owner, total="500", advance="500")

    assert carried(make_invoice(org, owner, total="1000")) == []


def test_advance_may_clear_old_dues_and_the_new_memo(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="1500")

    assert (due(first), due(second)) == (Decimal("0"), Decimal("0"))


def test_advance_above_previous_due_plus_total_is_rejected(org, owner):
    make_invoice(org, owner, total="500")

    with pytest.raises(BusinessError) as error:
        make_invoice(org, owner, total="1000", advance="1500.01")

    assert error.value.field == "advance"
    assert Invoice.objects.filter(organization=org).count() == 1
    assert Payment.objects.count() == 0


def test_payment_on_a_memo_pays_older_dues_first(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000")

    pay(org, owner, second, "600")

    assert (due(first), due(second)) == (Decimal("0"), Decimal("900"))
    old = Payment.objects.get(invoice=first)
    assert (old.amount, old.collected_on) == (Decimal("500"), second)
    assert Payment.objects.get(invoice=second).collected_on is None


def test_payment_on_an_old_memo_never_touches_newer_ones(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000")

    with pytest.raises(BusinessError):
        pay(org, owner, first, "600")
    pay(org, owner, first, "500")

    assert (due(first), due(second)) == (Decimal("0"), Decimal("1000"))
    assert carried(second) == []


def test_old_dues_can_be_collected_after_the_new_memo_is_paid(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000")
    pay(org, owner, second, "1500")

    assert (due(first), due(second)) == (Decimal("0"), Decimal("0"))
    with pytest.raises(BusinessError):
        pay(org, owner, second, "0.01")


def test_cancelled_memos_are_not_carried(org, owner):
    first = make_invoice(org, owner, total="500")
    services.cancel_invoice(org, owner, first.pk, reason="Mistake")

    assert carried(make_invoice(org, owner, total="1000")) == []


def test_cancelling_a_memo_keeps_the_money_it_collected_for_older_memos(org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="700")

    services.cancel_invoice(org, owner, second.pk, reason="Customer changed mind")

    assert due(first) == 0
    refund = Payment.objects.get(kind=PaymentKind.REFUND)
    assert (refund.invoice_id, refund.amount) == (second.pk, Decimal("200"))


def test_other_customers_and_tenants_dues_are_not_carried(org, other_org, owner, make_user):
    outsider = make_user(organization=other_org, username="outsider")
    make_invoice(org, owner, total="500", mobile="01811111111", name="Karim")
    make_invoice(other_org, outsider, total="900")

    assert carried(make_invoice(org, owner, total="1000")) == []


def test_reports_count_each_sale_and_collection_once(org, owner):
    make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="700")
    today = second.date

    report = reports.summary(org, today, today)

    assert (report["sales"], report["collected"], report["outstanding_due"]) == (
        Decimal("1500"),
        Decimal("700"),
        Decimal("800"),
    )


# --- API --------------------------------------------------------------------------------------


@pytest.fixture
def client(owner):
    api = APIClient()
    api.force_authenticate(owner)
    return api


def test_memo_detail_shows_previous_memos_and_totals(client, org, owner):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="700")

    body = client.get(f"/api/v1/invoices/{second.pk}/").json()

    assert body["previous_memos"] == [
        {
            "id": first.pk,
            "memo_no": first.memo_no,
            "date": first.date.isoformat(),
            "carried": "500.00",
            "due": "0.00",
        }
    ]
    assert (body["total"], body["previous_due"], body["payable"]) == (
        "1000.00",
        "500.00",
        "1500.00",
    )
    assert (body["received"], body["balance"]) == ("700.00", "800.00")
    old = client.get(f"/api/v1/invoices/{first.pk}/").json()
    assert old["payments"][0]["collected_on_memo"] == second.memo_no


def test_customer_detail_lists_unpaid_memos_oldest_first(client, org, owner):
    first = make_invoice(org, owner, total="500")
    make_invoice(org, owner, total="100", mobile="01811111111", name="Karim")
    third = make_invoice(org, owner, total="200")

    body = client.get(f"/api/v1/customers/{first.customer_id}/").json()

    assert [(m["memo_no"], m["due"]) for m in body["open_memos"]] == [
        (first.memo_no, "500.00"),
        (third.memo_no, "200.00"),
    ]
    assert body["total_due"] == "700.00"


@pytest.mark.parametrize("when", ["creating", "paying later"])
def test_paying_everything_on_the_third_memo_settles_the_first_two(client, org, owner, when):
    first = make_invoice(org, owner, total="500")
    second = make_invoice(org, owner, total="1000", advance="0")
    if when == "creating":
        third = make_invoice(org, owner, total="300", advance="1800")
    else:
        third = make_invoice(org, owner, total="300")
        pay(org, owner, third, "1800")

    def detail(memo):
        return client.get(f"/api/v1/invoices/{memo.pk}/").json()

    for memo, amount in ((first, "500.00"), (second, "1000.00")):
        body = detail(memo)
        assert (body["payment_status"], body["due"], body["balance"]) == ("paid", "0.00", "0.00")
        [payment] = body["payments"]
        assert (payment["amount"], payment["collected_on_memo"]) == (amount, third.memo_no)

    body = detail(third)
    assert (body["payment_status"], body["balance"], body["received"]) == (
        "paid",
        "0.00",
        "1800.00",
    )
    assert [(p["amount"], p["for_memo"]) for p in body["payments"]] == [
        ("500.00", first.memo_no),
        ("1000.00", second.memo_no),
        ("300.00", None),
    ]
    # Nothing is left to carry onto the next memo, and the money was counted once.
    assert carried(make_invoice(org, owner, total="50")) == []
    assert services.outstanding_due(org) == Decimal("50")
