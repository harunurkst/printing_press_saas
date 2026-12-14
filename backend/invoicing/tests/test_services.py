import datetime
from decimal import Decimal

import pytest
import time_machine
from django.utils import timezone

from core.exceptions import BusinessError
from invoicing import services
from invoicing.models import (
    Customer,
    Invoice,
    InvoiceStatus,
    OrderStatus,
    PaymentKind,
    PaymentMethod,
)
from invoicing.services import CustomerInput, ItemInput
from invoicing.tests.factories import CustomerFactory, SectionFactory, make_invoice

pytestmark = pytest.mark.django_db


def balance(invoice):
    inv = Invoice.objects.with_balance().get(pk=invoice.pk)
    return inv.paid, inv.due


@pytest.fixture
def section(org):
    return SectionFactory(organization=org, name="Offset")


def create(org, user, section, **kw):
    defaults = dict(
        customer=CustomerInput(mobile="+880 1712-345678", name="Rahim", address="Mirpur"),
        items=[
            ItemInput("Visiting card", Decimal("2"), Decimal("250.00"), section.id),
            ItemInput("Poster", Decimal("1.5"), Decimal("100.33"), section.id),
        ],
    )
    defaults.update(kw)
    return services.create_invoice(org, user, **defaults)


# --- create -----------------------------------------------------------------------------


def test_create_invoice_computes_totals_and_snapshots_customer(org, owner, section):
    inv = create(org, owner, section, discount=Decimal("50"))
    assert inv.memo_no == 1
    assert inv.subtotal == Decimal("650.50")  # 500.00 + round_half_up(150.495) = 150.50
    assert inv.total == Decimal("600.50")
    assert (inv.customer_mobile, inv.customer_name, inv.customer_address) == (
        "01712345678",
        "Rahim",
        "Mirpur",
    )
    assert [i.line_total for i in inv.items.all()] == [Decimal("500.00"), Decimal("150.50")]
    assert inv.created_by == owner
    assert balance(inv) == (Decimal("0"), Decimal("600.50"))


def test_create_invoice_creates_customer_once_and_reuses_by_mobile(org, owner, section):
    create(org, owner, section)
    create(org, owner, section, customer=CustomerInput(mobile="01712345678", name="Rahim Uddin"))
    assert Customer.objects.filter(organization=org).count() == 1
    customer = Customer.objects.get(organization=org)
    assert customer.name == "Rahim Uddin"  # latest details win
    assert customer.address == "Mirpur"  # blank input doesn't wipe saved address


def test_old_invoice_keeps_snapshot_after_customer_changes(org, owner, section):
    first = create(org, owner, section)
    create(org, owner, section, customer=CustomerInput("01712345678", "New Name", "Uttara"))
    first.refresh_from_db()
    assert (first.customer_name, first.customer_address) == ("Rahim", "Mirpur")


def test_memo_numbers_are_sequential_per_organization(org, other_org, owner, make_user, section):
    other_owner = make_user(organization=other_org)
    other_section = SectionFactory(organization=other_org)
    assert [create(org, owner, section).memo_no for _ in range(3)] == [1, 2, 3]
    assert create(other_org, other_owner, other_section).memo_no == 1


def test_create_invoice_with_advance_records_payment(org, owner, section):
    inv = make_invoice(org, owner, total="1000", advance="400", section=section)
    payment = inv.payments.get()
    assert (payment.kind, payment.amount, payment.created_by) == (
        PaymentKind.PAYMENT,
        Decimal("400"),
        owner,
    )
    assert balance(inv) == (Decimal("400"), Decimal("600"))


def test_create_invoice_rejects_advance_above_total(org, owner, section):
    with pytest.raises(BusinessError) as e:
        make_invoice(org, owner, total="100", advance="100.01", section=section)
    assert e.value.field == "advance"
    assert not Invoice.objects.exists()


def test_create_invoice_rejects_discount_above_subtotal(org, owner, section):
    with pytest.raises(BusinessError) as e:
        make_invoice(org, owner, total="100", discount=Decimal("100.01"), section=section)
    assert e.value.field == "discount"


def test_create_invoice_rejects_section_of_other_org(org, other_org, owner):
    foreign = SectionFactory(organization=other_org)
    with pytest.raises(BusinessError) as e:
        make_invoice(org, owner, section=foreign)
    assert e.value.field == "items"


def test_create_invoice_rejects_inactive_section(org, owner):
    with pytest.raises(BusinessError):
        make_invoice(org, owner, section=SectionFactory(organization=org, is_active=False))


def test_create_invoice_requires_name_for_new_customer(org, owner, section):
    with pytest.raises(BusinessError) as e:
        create(org, owner, section, customer=CustomerInput(mobile="01812345678", name=" "))
    assert e.value.field == "customer.name"


def test_create_invoice_for_existing_customer_does_not_need_name(org, owner, section):
    CustomerFactory(organization=org, mobile="01812345678", name="Karim")
    inv = create(org, owner, section, customer=CustomerInput(mobile="01812345678", name=""))
    assert inv.customer_name == "Karim"


def test_create_invoice_rejects_invalid_mobile(org, owner, section):
    with pytest.raises(BusinessError) as e:
        create(org, owner, section, customer=CustomerInput(mobile="12345", name="X"))
    assert e.value.field == "customer.mobile"


def test_create_invoice_requires_items(org, owner, section):
    with pytest.raises(BusinessError) as e:
        create(org, owner, section, items=[])
    assert e.value.field == "items"


@time_machine.travel(datetime.datetime(2026, 12, 13, 20, 0, tzinfo=datetime.UTC))
def test_invoice_date_defaults_to_dhaka_today_and_rejects_future(org, owner, section):
    # 20:00 UTC is already 14 Dec in Dhaka (UTC+6).
    assert create(org, owner, section).date == datetime.date(2026, 12, 14)
    with pytest.raises(BusinessError) as e:
        create(org, owner, section, date=datetime.date(2026, 12, 15))
    assert e.value.field == "date"


# --- payments ---------------------------------------------------------------------------


def test_partial_payments_until_paid(org, owner, section):
    inv = make_invoice(org, owner, total="1000", section=section)
    services.add_payment(org, owner, inv.id, amount=Decimal("300"), method=PaymentMethod.BKASH)
    assert balance(inv) == (Decimal("300"), Decimal("700"))
    services.add_payment(org, owner, inv.id, amount=Decimal("700"), method=PaymentMethod.CASH)
    assert balance(inv) == (Decimal("1000"), Decimal("0"))


def test_overpayment_is_rejected(org, owner, section):
    inv = make_invoice(org, owner, total="1000", advance="900", section=section)
    with pytest.raises(BusinessError) as e:
        services.add_payment(org, owner, inv.id, amount=Decimal("100.01"), method="cash")
    assert e.value.field == "amount"


@pytest.mark.parametrize("amount", ["0", "-5"])
def test_non_positive_payment_is_rejected(org, owner, section, amount):
    inv = make_invoice(org, owner, section=section)
    with pytest.raises(BusinessError):
        services.add_payment(org, owner, inv.id, amount=Decimal(amount), method="cash")


def test_payment_on_other_orgs_invoice_is_not_found(org, other_org, owner, make_user):
    other_owner = make_user(organization=other_org)
    foreign = make_invoice(other_org, other_owner)
    with pytest.raises(Invoice.DoesNotExist):
        services.add_payment(org, owner, foreign.id, amount=Decimal("1"), method="cash")


# --- update -----------------------------------------------------------------------------


def test_update_invoice_replaces_items_and_recomputes(org, owner, section):
    inv = make_invoice(org, owner, total="1000", advance="200", section=section)
    offset = SectionFactory(organization=org, name="Digital")
    updated = services.update_invoice(
        org,
        owner,
        inv.id,
        items=[ItemInput("Banner", Decimal("3"), Decimal("100"), offset.id)],
        discount=Decimal("10"),
        date=inv.date,
        note="rush",
    )
    assert (updated.subtotal, updated.total, updated.note) == (
        Decimal("300"),
        Decimal("290"),
        "rush",
    )
    assert [i.section for i in updated.items.all()] == [offset]
    assert updated.items.count() == 1
    assert updated.memo_no == inv.memo_no
    assert balance(updated) == (Decimal("200"), Decimal("90"))


def test_update_cannot_reduce_total_below_paid(org, owner, section):
    inv = make_invoice(org, owner, total="1000", advance="500", section=section)
    with pytest.raises(BusinessError):
        services.update_invoice(
            org,
            owner,
            inv.id,
            items=[ItemInput("Card", Decimal("1"), Decimal("499.99"), section.id)],
            discount=Decimal("0"),
            date=inv.date,
            note="",
        )


# --- cancel -----------------------------------------------------------------------------


def test_cancel_unpaid_invoice(org, owner, section):
    inv = make_invoice(org, owner, section=section)
    cancelled = services.cancel_invoice(org, owner, inv.id, reason="Customer changed mind")
    assert cancelled.status == InvoiceStatus.CANCELLED
    assert cancelled.cancelled_by == owner
    assert cancelled.cancelled_at is not None
    assert not cancelled.payments.exists()


def test_cancel_paid_invoice_records_full_refund(org, owner, section):
    inv = make_invoice(org, owner, total="1000", advance="600", section=section)
    services.add_payment(org, owner, inv.id, amount=Decimal("100"), method="cash")
    services.cancel_invoice(org, owner, inv.id, reason="Wrong job", refund_method="bkash")
    refund = inv.payments.get(kind=PaymentKind.REFUND)
    assert (refund.amount, refund.method) == (Decimal("700"), "bkash")
    assert balance(inv)[0] == Decimal("0")


def test_cancel_requires_reason(org, owner, section):
    inv = make_invoice(org, owner, section=section)
    with pytest.raises(BusinessError) as e:
        services.cancel_invoice(org, owner, inv.id, reason="  ")
    assert e.value.field == "reason"


def test_cancelled_invoice_is_frozen(org, owner, section):
    inv = make_invoice(org, owner, section=section)
    services.cancel_invoice(org, owner, inv.id, reason="dup")
    with pytest.raises(BusinessError):
        services.add_payment(org, owner, inv.id, amount=Decimal("1"), method="cash")
    with pytest.raises(BusinessError):
        services.cancel_invoice(org, owner, inv.id, reason="again")
    with pytest.raises(BusinessError):
        services.update_invoice(
            org,
            owner,
            inv.id,
            items=[ItemInput("x", Decimal("1"), Decimal("1"), section.id)],
            discount=Decimal("0"),
            date=inv.date,
            note="",
        )


def test_customer_due_sums_active_invoices_only(org, owner, section):
    a = make_invoice(org, owner, total="1000", advance="300", section=section)
    make_invoice(org, owner, total="500", section=section)
    c = make_invoice(org, owner, total="999", section=section)
    services.cancel_invoice(org, owner, c.id, reason="dup")
    assert services.customer_due(a.customer) == Decimal("1200")


# --- per-item sections ------------------------------------------------------------------


def test_each_item_keeps_its_own_section(org, owner, section):
    binding = SectionFactory(organization=org, name="Binding")
    inv = create(
        org,
        owner,
        section,
        items=[
            ItemInput("Visiting card", Decimal("1"), Decimal("100"), section.id),
            ItemInput("Spiral binding", Decimal("1"), Decimal("50"), binding.id),
        ],
    )
    assert [i.section for i in inv.items.all()] == [section, binding]


def test_item_with_inactive_section_is_rejected(org, owner, section):
    old = SectionFactory(organization=org, is_active=False)
    with pytest.raises(BusinessError) as e:
        create(
            org,
            owner,
            section,
            items=[
                ItemInput("Card", Decimal("1"), Decimal("1"), section.id),
                ItemInput("Poster", Decimal("1"), Decimal("1"), old.id),
            ],
        )
    assert e.value.field == "items"
    assert not Invoice.objects.exists()


# --- promised delivery and payment dates --------------------------------------------------


def test_create_and_update_keep_promised_dates(org, owner, section):
    memo_day = timezone.localdate()
    deliver, pay_by = memo_day + datetime.timedelta(days=3), memo_day + datetime.timedelta(days=7)
    inv = create(org, owner, section, delivery_date=deliver, payment_due_date=pay_by)
    assert (inv.delivery_date, inv.payment_due_date) == (deliver, pay_by)

    updated = services.update_invoice(
        org,
        owner,
        inv.id,
        items=[ItemInput("Card", Decimal("1"), Decimal("10"), section.id)],
        discount=Decimal("0"),
        date=inv.date,
        note="",
        delivery_date=None,
        payment_due_date=pay_by,
    )
    assert (updated.delivery_date, updated.payment_due_date) == (None, pay_by)


@pytest.mark.parametrize("field", ["delivery_date", "payment_due_date"])
def test_promised_dates_cannot_be_before_memo_date(org, owner, section, field):
    yesterday = timezone.localdate() - datetime.timedelta(days=1)
    with pytest.raises(BusinessError) as e:
        create(org, owner, section, **{field: yesterday})
    assert e.value.field == field


# --- order status -------------------------------------------------------------------------


def test_new_memo_is_pending_and_status_moves_both_ways(org, owner, section):
    inv = make_invoice(org, owner, section=section)
    assert inv.order_status == OrderStatus.PENDING
    for status in [OrderStatus.READY, OrderStatus.WORKING, OrderStatus.DELIVERED]:
        assert services.set_order_status(org, owner, inv.id, status=status).order_status == status
    inv.refresh_from_db()
    assert inv.order_status == OrderStatus.DELIVERED


def test_cancelled_memo_order_status_is_frozen(org, owner, section):
    inv = make_invoice(org, owner, section=section)
    services.cancel_invoice(org, owner, inv.id, reason="dup")
    with pytest.raises(BusinessError):
        services.set_order_status(org, owner, inv.id, status=OrderStatus.READY)


def test_order_status_of_other_orgs_memo_is_not_found(org, other_org, owner, make_user):
    stranger = make_user(organization=other_org)
    foreign = make_invoice(other_org, stranger)
    with pytest.raises(Invoice.DoesNotExist):
        services.set_order_status(org, owner, foreign.id, status=OrderStatus.READY)
