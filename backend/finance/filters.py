import django_filters

from finance.models import Category, Entry, EntryKind


class EntryFilter(django_filters.FilterSet):
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")
    is_void = django_filters.BooleanFilter(
        field_name="voided_at", lookup_expr="isnull", exclude=True
    )

    class Meta:
        model = Entry
        fields = ["category", "method"]


class CategoryFilter(django_filters.FilterSet):
    kind = django_filters.ChoiceFilter(choices=EntryKind.choices)

    class Meta:
        model = Category
        fields = ["is_active"]
