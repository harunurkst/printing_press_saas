"""A line is priced either as quantity x rate or as a total typed in by hand."""

from decimal import Decimal

import pytest
from rest_framework.test import APIClient

from core.exceptions import BusinessError
from core.models import DefaultRole
from core.tests.factories import OrganizationFactory, UserFactory
from invoicing import services
from invoicing.services import CustomerInput, ItemInput
from invoicing.tests.factories import SectionFactory

pytestmark = pytest.mark.django_db

D = Decimal


@pytest.fixture
def org():
    return OrganizationFactory()


@pytest.fixture
def user(org):
    return UserFactory(organization=org)


@pytest.fixture
def section(org):
    return SectionFactory(organization=org)


def create(org, user, *items):
    return services.create_invoice(
        org, user, customer=CustomerInput("01712345678", "Rahim"), items=list(items)
    )


def test_manual_total_needs_no_quantity_or_rate(org, user, section):
    invoice = create(
        org,
        user,
        ItemInput("Banner", None, None, section.id, line_total=D("750")),
        ItemInput("Cards", D("500"), D("1.50"), section.id),
    )

    manual, computed = invoice.items.all()
    assert (manual.quantity, manual.unit_price, manual.line_total) == (None, None, D("750.00"))
    assert computed.line_total == D("750.00")
    assert invoice.total == D("1500.00")


def test_manual_total_may_keep_a_quantity(org, user, section):
    invoice = create(
        org, user, ItemInput("Cards", D("1000"), None, section.id, line_total=D("900"))
    )

    item = invoice.items.get()
    assert (item.quantity, item.unit_price, item.line_total) == (D("1000"), None, D("900"))


@pytest.mark.parametrize(
    ("quantity", "unit_price", "line_total"),
    [
        (None, None, None),  # no price at all
        (None, D("5"), None),  # a rate needs a quantity
        (D("2"), D("5"), D("99")),  # the client can't override a computed total
        (None, None, D("-1")),
        (D("0"), None, D("10")),
    ],
)
def test_rejects_unclear_or_invalid_pricing(org, user, section, quantity, unit_price, line_total):
    with pytest.raises(BusinessError):
        create(
            org,
            user,
            ItemInput("Banner", quantity, unit_price, section.id, line_total=line_total),
        )


def test_api_accepts_and_returns_a_manual_total(org, section):
    client = APIClient()
    client.force_authenticate(UserFactory(organization=org, role=DefaultRole.OWNER))
    payload = {
        "customer": {"mobile": "01712345678", "name": "Rahim"},
        "items": [{"description": "Banner", "section": section.id, "line_total": "750"}],
    }

    response = client.post("/api/v1/invoices/", payload, format="json")

    assert response.status_code == 201, response.json()
    [item] = response.json()["items"]
    assert (item["quantity"], item["unit_price"], item["line_total"]) == (None, None, "750.00")
