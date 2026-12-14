"""Stock rules. Every stock movement goes through these functions."""

from datetime import date as Date
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum
from django.utils import timezone

from core.exceptions import BusinessError
from core.models import Organization, User
from inventory.models import ZERO_QTY, MovementType, StockItem, StockMovement


def _locked_item(org: Organization, item_id: int) -> StockItem:
    """Lock the item so two stock-outs can't both pass the on-hand check."""
    item = StockItem.objects.select_for_update().get(organization=org, pk=item_id)
    if not item.is_active:
        raise BusinessError("This item is inactive. Activate it before moving stock.")
    return item


def _on_hand(item: StockItem) -> Decimal:
    return item.movements.aggregate(s=Sum("quantity"))["s"] or ZERO_QTY


def _check_quantity(quantity: Decimal) -> None:
    if quantity <= 0:
        raise BusinessError("Quantity must be more than 0.", field="quantity")


def _check_date(value: Date | None) -> Date:
    value = value or timezone.localdate()
    if value > timezone.localdate():
        raise BusinessError("Date cannot be in the future.", field="date")
    return value


def _create(
    org: Organization,
    user: User,
    item: StockItem,
    type: str,
    quantity: Decimal,
    date: Date | None,
    note: str,
    unit_cost: Decimal | None = None,
) -> StockMovement:
    return StockMovement.objects.create(
        organization=org,
        created_by=user,
        item=item,
        type=type,
        quantity=quantity,
        unit_cost=unit_cost,
        date=_check_date(date),
        note=note.strip(),
    )


@transaction.atomic
def record_stock_in(
    org: Organization,
    user: User,
    item_id: int,
    *,
    quantity: Decimal,
    unit_cost: Decimal | None = None,
    date: Date | None = None,
    note: str = "",
) -> StockMovement:
    item = _locked_item(org, item_id)
    _check_quantity(quantity)
    if unit_cost is not None and unit_cost < 0:
        raise BusinessError("Unit cost cannot be negative.", field="unit_cost")
    return _create(org, user, item, MovementType.IN, quantity, date, note, unit_cost)


@transaction.atomic
def record_stock_out(
    org: Organization,
    user: User,
    item_id: int,
    *,
    quantity: Decimal,
    date: Date | None = None,
    note: str = "",
) -> StockMovement:
    item = _locked_item(org, item_id)
    _check_quantity(quantity)
    on_hand = _on_hand(item)
    if quantity > on_hand:
        raise BusinessError(
            f"Only {on_hand:.3f} {item.unit} in stock. Enter a smaller quantity.",
            field="quantity",
        )
    return _create(org, user, item, MovementType.OUT, -quantity, date, note)


@transaction.atomic
def adjust_stock(
    org: Organization,
    user: User,
    item_id: int,
    *,
    counted: Decimal,
    note: str,
    date: Date | None = None,
) -> StockMovement:
    """Set on hand to the physically counted quantity; stores the difference."""
    item = _locked_item(org, item_id)
    if counted < 0:
        raise BusinessError("Counted quantity cannot be negative.", field="counted")
    if not note.strip():
        raise BusinessError("Enter a reason for the adjustment.", field="note")
    difference = counted - _on_hand(item)
    if difference == 0:
        raise BusinessError("Stock already matches this count.", field="counted")
    return _create(org, user, item, MovementType.ADJUST, difference, date, note)
