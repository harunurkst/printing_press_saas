import django_filters

from inventory.models import MovementType, StockItem, StockMovement


class StockItemFilter(django_filters.FilterSet):
    # Needs the `is_low` annotation from StockItem.objects.with_on_hand().
    low = django_filters.BooleanFilter(field_name="is_low")
    search = django_filters.CharFilter(field_name="name", lookup_expr="icontains")

    class Meta:
        model = StockItem
        fields = ["is_active"]


class StockMovementFilter(django_filters.FilterSet):
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")
    type = django_filters.ChoiceFilter(choices=MovementType.choices)

    class Meta:
        model = StockMovement
        fields = ["item"]
