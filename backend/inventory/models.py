from decimal import Decimal

from django.db import models
from django.db.models import (
    BooleanField,
    DecimalField,
    ExpressionWrapper,
    F,
    OuterRef,
    Q,
    Subquery,
    Sum,
    Value,
)
from django.db.models.functions import Coalesce, Lower
from django.utils import timezone

from core.models import TenantModel

ZERO_QTY = Decimal("0.000")


class Unit(models.TextChoices):
    SHEET = "sheet", "Sheet"
    REAM = "ream", "Ream"
    KG = "kg", "Kg"
    LITRE = "litre", "Litre"
    PIECE = "piece", "Piece"


class MovementType(models.TextChoices):
    IN = "in", "Stock in"
    OUT = "out", "Stock out"
    ADJUST = "adjust", "Adjustment"


def quantity_field(**kwargs) -> models.DecimalField:
    return models.DecimalField(max_digits=12, decimal_places=3, **kwargs)


class StockItemQuerySet(models.QuerySet):
    def with_on_hand(self):
        """Annotate `on_hand` (sum of movements) and `is_low` (on hand <= reorder level)."""
        total = (
            StockMovement.objects.filter(item=OuterRef("pk"))
            .values("item")
            .annotate(s=Sum("quantity"))
            .values("s")
        )
        qty = DecimalField(max_digits=12, decimal_places=3)
        return self.annotate(
            on_hand=Coalesce(Subquery(total, output_field=qty), Value(ZERO_QTY), output_field=qty)
        ).annotate(
            is_low=ExpressionWrapper(
                Q(on_hand__lte=F("reorder_level")), output_field=BooleanField()
            )
        )


class StockItem(TenantModel):
    """Paper, ink, plates... On hand is never stored; it is the sum of the item's movements."""

    name = models.CharField(max_length=150)
    unit = models.CharField(max_length=10, choices=Unit.choices)
    reorder_level = quantity_field(default=ZERO_QTY)
    is_active = models.BooleanField(default=True)

    objects = StockItemQuerySet.as_manager()

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                "organization", Lower("name"), name="stock_item_name_unique_per_org"
            ),
            models.CheckConstraint(
                condition=Q(reorder_level__gte=0), name="stock_item_reorder_level_gte_0"
            ),
        ]

    def __str__(self) -> str:
        return self.name


class StockMovement(TenantModel):
    """One change to stock. Signed quantity: in > 0, out < 0, adjust either way.
    Never edited or deleted; a mistake is corrected with an adjustment."""

    item = models.ForeignKey(StockItem, on_delete=models.PROTECT, related_name="movements")
    type = models.CharField(max_length=10, choices=MovementType.choices)
    quantity = quantity_field()
    unit_cost = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    date = models.DateField(default=timezone.localdate)
    note = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-date", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    Q(type=MovementType.IN, quantity__gt=0)
                    | Q(type=MovementType.OUT, quantity__lt=0)
                    | (Q(type=MovementType.ADJUST) & ~Q(quantity=0))
                ),
                name="stock_movement_quantity_sign_matches_type",
            ),
            models.CheckConstraint(
                condition=Q(unit_cost__isnull=True) | Q(type=MovementType.IN, unit_cost__gte=0),
                name="stock_movement_unit_cost_only_for_in",
            ),
        ]
        indexes = [models.Index(fields=["organization", "item", "date"])]

    def __str__(self) -> str:
        return f"{self.get_type_display()} {self.quantity} {self.item}"
