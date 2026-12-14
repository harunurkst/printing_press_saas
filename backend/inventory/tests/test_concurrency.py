"""Two storekeepers issuing the last reams at the same moment must not push stock below zero."""

from decimal import Decimal

import pytest

from core.exceptions import BusinessError
from inventory import services
from inventory.models import StockItem
from inventory.tests.factories import StockItemFactory
from invoicing.tests.test_concurrency import run_concurrently

pytestmark = pytest.mark.django_db(transaction=True)


def test_concurrent_stock_outs_cannot_go_below_zero(org, owner):
    item = StockItemFactory(organization=org)
    services.record_stock_in(org, owner, item.id, quantity=Decimal("10"))
    errors = run_concurrently(
        lambda i: services.record_stock_out(org, owner, item.id, quantity=Decimal("6")), 4
    )
    assert len(errors) == 3 and all(isinstance(e, BusinessError) for e in errors)
    assert StockItem.objects.with_on_hand().get(pk=item.pk).on_hand == Decimal("4")
