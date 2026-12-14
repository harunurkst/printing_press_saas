import factory

from core.tests.factories import OrganizationFactory
from finance.models import Category, EntryKind


class CategoryFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Category

    organization = factory.SubFactory(OrganizationFactory)
    kind = EntryKind.EXPENSE
    name = factory.Sequence(lambda n: f"Category {n}")
