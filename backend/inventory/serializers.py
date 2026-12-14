from decimal import Decimal

from django.db.models.functions import Lower
from rest_framework import serializers

from inventory.models import StockItem, StockMovement

MIN_QTY = Decimal("0.001")


def quantity(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(max_digits=12, decimal_places=3, **kwargs)


class StockItemSerializer(serializers.ModelSerializer):
    on_hand = quantity(read_only=True)
    is_low = serializers.BooleanField(read_only=True)

    class Meta:
        model = StockItem
        fields = ["id", "name", "unit", "reorder_level", "is_active", "on_hand", "is_low"]
        extra_kwargs = {"reorder_level": {"min_value": Decimal("0")}}

    def get_fields(self):
        fields = super().get_fields()
        # The unit is fixed once created: changing it would change what past movements mean.
        if self.instance is not None:
            fields["unit"].read_only = True
        return fields

    def validate_name(self, value: str) -> str:
        name = value.strip()
        if not name:
            raise serializers.ValidationError("Enter the item name.")
        org = self.context["request"].user.organization
        clash = (
            StockItem.objects.filter(organization=org)
            .annotate(n=Lower("name"))
            .filter(n=name.lower())
        )
        if self.instance is not None:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("An item with this name already exists.")
        return name


class StockMovementSerializer(serializers.ModelSerializer):
    item = serializers.SerializerMethodField()
    created_by = serializers.CharField(source="created_by.username", read_only=True)

    class Meta:
        model = StockMovement
        fields = [
            "id",
            "date",
            "item",
            "type",
            "quantity",
            "unit_cost",
            "note",
            "created_by",
            "created_at",
        ]

    def get_item(self, movement: StockMovement) -> dict:
        item = movement.item
        return {"id": item.pk, "name": item.name, "unit": item.unit}


class _MovementInput(serializers.Serializer):
    date = serializers.DateField(required=False)
    note = serializers.CharField(required=False, allow_blank=True, default="", max_length=255)


class StockInSerializer(_MovementInput):
    quantity = quantity(min_value=MIN_QTY)
    unit_cost = serializers.DecimalField(
        max_digits=12, decimal_places=2, min_value=Decimal("0"), required=False, allow_null=True
    )


class StockOutSerializer(_MovementInput):
    quantity = quantity(min_value=MIN_QTY)


class AdjustSerializer(_MovementInput):
    counted = quantity(min_value=Decimal("0"))
    note = serializers.CharField(max_length=255)
