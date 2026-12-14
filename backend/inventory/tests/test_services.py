import datetime
from decimal import Decimal

import pytest
import time_machine

from core.exceptions import BusinessError
from inventory import services
from inventory.models import MovementType, StockItem, StockMovement
from inventory.tests.factories import StockItemFactory

pytestmark = pytest.mark.django_db


@pytest.fixture
def paper(org):
    return StockItemFactory(organization=org, name="Offset paper 80gsm", reorder_level=Decimal("5"))


def stock_in(org, user, item, qty="10", **kw):
    return services.record_stock_in(org, user, item.id, quantity=Decimal(qty), **kw)


def on_hand(item):
    return StockItem.objects.with_on_hand().get(pk=item.pk).on_hand


def test_stock_in_adds_to_on_hand(org, owner, paper):
    m = stock_in(org, owner, paper, "12.5", unit_cost=Decimal("950"), note=" From Hasan ")
    assert (m.type, m.quantity, m.unit_cost, m.note) == (
        MovementType.IN,
        Decimal("12.5"),
        Decimal("950"),
        "From Hasan",
    )
    assert m.created_by == owner and m.organization == org
    assert on_hand(paper) == Decimal("12.5")


def test_new_item_has_zero_on_hand_and_is_low(org, paper):
    item = StockItem.objects.with_on_hand().get(pk=paper.pk)
    assert item.on_hand == Decimal("0") and item.is_low is True


def test_stock_out_is_stored_negative(org, owner, paper):
    stock_in(org, owner, paper, "10")
    m = services.record_stock_out(org, owner, paper.id, quantity=Decimal("3.25"))
    assert (m.type, m.quantity, m.unit_cost) == (MovementType.OUT, Decimal("-3.25"), None)
    assert on_hand(paper) == Decimal("6.75")


def test_stock_out_cannot_go_below_zero(org, owner, paper):
    stock_in(org, owner, paper, "2")
    with pytest.raises(BusinessError) as e:
        services.record_stock_out(org, owner, paper.id, quantity=Decimal("2.001"))
    assert e.value.field == "quantity"
    assert "2.000" in e.value.message  # tells the clerk how much is left
    services.record_stock_out(org, owner, paper.id, quantity=Decimal("2"))
    assert on_hand(paper) == Decimal("0")


def test_adjust_sets_on_hand_to_counted_quantity(org, owner, paper):
    stock_in(org, owner, paper, "10")
    down = services.adjust_stock(org, owner, paper.id, counted=Decimal("7"), note="Damaged")
    assert (down.type, down.quantity) == (MovementType.ADJUST, Decimal("-3"))
    up = services.adjust_stock(org, owner, paper.id, counted=Decimal("9.5"), note="Recount")
    assert up.quantity == Decimal("2.5")
    assert on_hand(paper) == Decimal("9.5")


def test_adjust_rules(org, owner, paper):
    stock_in(org, owner, paper, "4")
    with pytest.raises(BusinessError) as e:
        services.adjust_stock(org, owner, paper.id, counted=Decimal("4"), note="x")
    assert e.value.field == "counted"  # nothing to adjust
    with pytest.raises(BusinessError) as e:
        services.adjust_stock(org, owner, paper.id, counted=Decimal("-1"), note="x")
    assert e.value.field == "counted"
    with pytest.raises(BusinessError) as e:
        services.adjust_stock(org, owner, paper.id, counted=Decimal("1"), note="  ")
    assert e.value.field == "note"
    assert StockMovement.objects.count() == 1


@pytest.mark.parametrize("qty", ["0", "-1"])
def test_quantity_must_be_positive(org, owner, paper, qty):
    with pytest.raises(BusinessError) as e:
        stock_in(org, owner, paper, qty)
    assert e.value.field == "quantity"
    with pytest.raises(BusinessError) as e:
        services.record_stock_out(org, owner, paper.id, quantity=Decimal(qty))
    assert e.value.field == "quantity"


def test_unit_cost_cannot_be_negative(org, owner, paper):
    with pytest.raises(BusinessError) as e:
        stock_in(org, owner, paper, unit_cost=Decimal("-1"))
    assert e.value.field == "unit_cost"


@time_machine.travel(datetime.datetime(2026, 12, 13, 20, 0, tzinfo=datetime.UTC))
def test_date_defaults_to_dhaka_today_and_rejects_future(org, owner, paper):
    assert stock_in(org, owner, paper).date == datetime.date(2026, 12, 14)
    with pytest.raises(BusinessError) as e:
        stock_in(org, owner, paper, date=datetime.date(2026, 12, 15))
    assert e.value.field == "date"


def test_inactive_item_takes_no_movements(org, owner):
    item = StockItemFactory(organization=org, is_active=False)
    with pytest.raises(BusinessError):
        stock_in(org, owner, item)


def test_other_tenant_item_is_not_found(org, other_org, owner):
    foreign = StockItemFactory(organization=other_org)
    with pytest.raises(StockItem.DoesNotExist):
        stock_in(org, owner, foreign)
    assert not StockMovement.objects.exists()


def test_low_stock_flag(org, owner, paper):
    stock_in(org, owner, paper, "5")
    assert StockItem.objects.with_on_hand().get(pk=paper.pk).is_low is True  # at reorder level
    stock_in(org, owner, paper, "0.001")
    assert StockItem.objects.with_on_hand().get(pk=paper.pk).is_low is False
