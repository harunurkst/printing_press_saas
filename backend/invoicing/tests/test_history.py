"""Every change to a memo is kept: what changed, from what, to what, when and by whom."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from core.models import DefaultRole
from core.tests.factories import OrganizationFactory, UserFactory
from invoicing import services
from invoicing.models import InvoiceChange
from invoicing.services import ItemInput
from invoicing.tests.factories import make_invoice

pytestmark = pytest.mark.django_db

D = Decimal


@pytest.fixture
def org():
    return OrganizationFactory()


@pytest.fixture
def owner(org):
    return UserFactory(organization=org, role=DefaultRole.OWNER)


def client_for(user):
    client = APIClient()
    client.force_authenticate(user)
    return client


def edit(org, user, invoice, **overrides):
    """Save the memo again as it is, except for `overrides`."""
    items = [
        ItemInput(i.description, i.quantity, i.unit_price, i.section_id, i.gsm)
        for i in invoice.items.all()
    ]
    kwargs = {"items": items, "discount": invoice.discount, "date": invoice.date, "note": ""}
    return services.update_invoice(org, user, invoice.pk, **{**kwargs, **overrides})


def changes_of(invoice):
    return [
        {c["field"]: (c["old"], c["new"]) for c in row.changes}
        for row in InvoiceChange.objects.filter(invoice=invoice).order_by("id")
    ]


def test_creating_a_memo_records_no_change(org, owner):
    invoice = make_invoice(org, owner)

    assert changes_of(invoice) == []


def test_edit_records_old_and_new_values_and_who(org, owner):
    invoice = make_invoice(org, owner, total="1000.00")
    section = invoice.items.get().section

    edit(
        org,
        owner,
        invoice,
        items=[ItemInput("Visiting card", None, None, section.id, line_total=D("900"))],
        note="Matt finish",
    )

    [changes] = changes_of(invoice)
    assert set(changes) == {"total", "note", "items"}
    assert changes["total"] == ("1000.00", "900.00")
    assert changes["note"] == ("", "Matt finish")
    old_items, new_items = changes["items"]
    assert old_items == [
        {
            "section": section.name,
            "description": "Visiting card",
            "gsm": None,
            "quantity": "1.000",
            "unit_price": "1000.00",
            "line_total": "1000.00",
        }
    ]
    assert new_items[0]["unit_price"] is None
    assert new_items[0]["line_total"] == "900.00"
    assert InvoiceChange.objects.get().created_by == owner


def test_saving_without_changes_records_nothing(org, owner):
    invoice = make_invoice(org, owner)

    edit(org, owner, invoice)

    assert changes_of(invoice) == []


def test_status_payment_date_and_cancel_are_recorded(org, owner):
    invoice = make_invoice(org, owner)
    tomorrow = timezone.localdate() + timedelta(days=1)

    services.set_order_status(org, owner, invoice.pk, status="working")
    services.set_payment_due_date(org, owner, invoice.pk, date=tomorrow)
    services.add_payment(
        org,
        owner,
        invoice.pk,
        amount=D("100"),
        method="cash",
        next_due_date=tomorrow + timedelta(days=1),
    )
    services.cancel_invoice(org, owner, invoice.pk, reason="Wrong customer")

    status, first_date, next_date, cancel = changes_of(invoice)
    assert status == {"order_status": ("pending", "working")}
    assert first_date == {"payment_due_date": (None, tomorrow.isoformat())}
    assert next_date["payment_due_date"][0] == tomorrow.isoformat()
    assert cancel == {
        "status": ("active", "cancelled"),
        "cancel_reason": ("", "Wrong customer"),
    }


def test_owner_reads_history_newest_first(org, owner):
    invoice = make_invoice(org, owner)
    services.set_order_status(org, owner, invoice.pk, status="working")
    services.set_order_status(org, owner, invoice.pk, status="ready")

    response = client_for(owner).get(f"/api/v1/invoices/{invoice.pk}/history/")

    assert response.status_code == 200
    newest = response.json()["results"][0]
    assert newest["changes"] == [{"field": "order_status", "old": "working", "new": "ready"}]
    assert newest["changed_by"] == owner.username
    assert newest["changed_at"]


@pytest.mark.parametrize(
    "role",
    [DefaultRole.MANAGER, DefaultRole.ACCOUNTANT, DefaultRole.STAFF, DefaultRole.STOREKEEPER],
)
def test_history_is_for_the_owner_only(org, owner, role):
    invoice = make_invoice(org, owner)
    other = UserFactory(organization=org, role=role)

    response = client_for(other).get(f"/api/v1/invoices/{invoice.pk}/history/")

    assert response.status_code == 403


def test_other_tenants_history_is_not_found(org, owner):
    invoice = make_invoice(org, owner)
    outsider = UserFactory(organization=OrganizationFactory(), role=DefaultRole.OWNER)

    response = client_for(outsider).get(f"/api/v1/invoices/{invoice.pk}/history/")

    assert response.status_code == 404
