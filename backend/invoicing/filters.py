import re

import django_filters
from django.core.exceptions import ValidationError
from django.db.models import Case, Exists, IntegerField, OuterRef, Q, When

from core.validators import normalize_mobile
from invoicing.models import (
    Channel,
    Customer,
    Invoice,
    InvoiceItem,
    InvoiceStatus,
    OrderStatus,
)


def _filter_mobile(field: str):
    def method(queryset, name, value):
        try:
            return queryset.filter(**{field: normalize_mobile(value)})
        except ValidationError:
            return queryset.none()

    return method


class InvoiceFilter(django_filters.FilterSet):
    date_from = django_filters.DateFilter(field_name="date", lookup_expr="gte")
    date_to = django_filters.DateFilter(field_name="date", lookup_expr="lte")
    status = django_filters.ChoiceFilter(choices=InvoiceStatus.choices)
    order_status = django_filters.ChoiceFilter(choices=OrderStatus.choices)
    channel = django_filters.ChoiceFilter(choices=Channel.choices)
    section = django_filters.NumberFilter(method="filter_section")
    mobile = django_filters.CharFilter(method=_filter_mobile("customer_mobile"))
    has_due = django_filters.BooleanFilter(method="filter_has_due")
    q = django_filters.CharFilter(method="filter_q")

    class Meta:
        model = Invoice
        fields = ["memo_no", "customer"]

    def filter_section(self, queryset, name, value):
        """Memos with at least one line from this section (EXISTS: no duplicate rows)."""
        lines = InvoiceItem.objects.filter(invoice=OuterRef("pk"), section_id=value)
        return queryset.filter(Exists(lines))

    def filter_q(self, queryset, name, value):
        """The memo search box. Digits: memo number or any part of the mobile (an exact memo
        number is listed first). Anything else: part of the customer's name."""
        text = value.strip()
        if not text:
            return queryset
        if not re.fullmatch(r"[\d\s+\-]+", text):
            return queryset.filter(customer_name__icontains=text)

        digits = re.sub(r"\D", "", text)
        mobile_part = digits[2:] if digits.startswith("880") else digits  # +880 17.. -> 017..
        match = Q(customer_mobile__contains=mobile_part)
        if len(digits) > 9:  # longer than any memo number (and avoids integer overflow)
            return queryset.filter(match)
        memo_no = int(digits)
        exact_first = Case(When(memo_no=memo_no, then=0), default=1, output_field=IntegerField())
        return (
            queryset.filter(match | Q(memo_no=memo_no))
            .annotate(exact_memo=exact_first)
            .order_by("exact_memo", "-memo_no")
        )

    def filter_has_due(self, queryset, name, value):
        # Needs the `due` annotation from Invoice.objects.with_balance().
        active = queryset.filter(status=InvoiceStatus.ACTIVE)
        return active.filter(due__gt=0) if value else active.filter(due__lte=0)


class CustomerFilter(django_filters.FilterSet):
    mobile = django_filters.CharFilter(method=_filter_mobile("mobile"))
    search = django_filters.CharFilter(method="filter_search")

    class Meta:
        model = Customer
        fields: list[str] = []

    def filter_search(self, queryset, name, value):
        from django.db.models import Q

        return queryset.filter(Q(name__icontains=value) | Q(mobile__contains=value))
