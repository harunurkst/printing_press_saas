from decimal import Decimal

import factory

from core.tests.factories import OrganizationFactory
from invoicing import services
from invoicing.models import Customer, Section
from invoicing.services import CustomerInput, ItemInput


class SectionFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Section

    organization = factory.SubFactory(OrganizationFactory)
    name = factory.Sequence(lambda n: f"Section {n}")


class CustomerFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Customer

    organization = factory.SubFactory(OrganizationFactory)
    mobile = factory.Sequence(lambda n: f"0171{n:07d}")
    name = factory.Sequence(lambda n: f"Customer {n}")


def make_invoice(
    org, user, *, total="1000.00", advance="0", mobile="01712345678", name="Rahim", **kwargs
):
    """Create an invoice through the real service: one item whose price is `total`."""
    section = kwargs.pop("section", None) or SectionFactory(organization=org)
    return services.create_invoice(
        org,
        user,
        customer=CustomerInput(mobile=mobile, name=name, address="Dhaka"),
        section_id=section.id,
        items=[ItemInput("Visiting card", Decimal("1"), Decimal(total))],
        advance=Decimal(advance),
        **kwargs,
    )
