import factory

from core.tests.factories import OrganizationFactory
from inventory.models import StockItem, Unit


class StockItemFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = StockItem

    organization = factory.SubFactory(OrganizationFactory)
    name = factory.Sequence(lambda n: f"Item {n}")
    unit = Unit.REAM
