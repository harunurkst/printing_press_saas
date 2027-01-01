import calendar
from datetime import date as Date
from decimal import Decimal

from django.utils import timezone
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response

from core.views import TenantViewSet
from finance import reports, services
from finance.filters import CategoryFilter, EntryFilter
from finance.models import Category, Entry, EntryKind
from finance.serializers import (
    CategorySerializer,
    CollectionSerializer,
    DateRangeSerializer,
    EntryCreateSerializer,
    EntryRowsQuerySerializer,
    EntrySerializer,
    SalesMemoSerializer,
    VoidSerializer,
)

MAX_DAILY_DAYS = 366


class CategoryViewSet(
    TenantViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    filterset_class = CategoryFilter
    required_permissions = {
        "list": "finance.view",
        "retrieve": "finance.view",
        "create": "settings.manage",
        "update": "settings.manage",
        "partial_update": "settings.manage",
    }


class _EntryViewSet(TenantViewSet, mixins.ListModelMixin, mixins.RetrieveModelMixin):
    """Shared by /expenses/ and /incomes/. The kind comes from the endpoint, never the client."""

    kind: str
    serializer_class = EntrySerializer
    filterset_class = EntryFilter
    required_permissions = {
        "list": "finance.view",
        "retrieve": "finance.view",
        "create": "finance.create",
        "void": "finance.void",
    }

    def get_queryset(self):
        return Entry.objects.filter(organization=self.org, kind=self.kind).select_related(
            "category", "created_by", "voided_by"
        )

    def create(self, request):
        data = EntryCreateSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        d = data.validated_data
        entry = services.record_entry(
            self.org,
            request.user,
            kind=self.kind,
            category_id=d["category"],
            amount=d["amount"],
            method=d["method"],
            date=d.get("date"),
            note=d["note"],
        )
        return Response(EntrySerializer(entry).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def void(self, request, pk=None):
        entry = self.get_object()
        data = VoidSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        entry = services.void_entry(self.org, request.user, entry.pk, **data.validated_data)
        return Response(EntrySerializer(entry).data)


class ExpenseViewSet(_EntryViewSet):
    kind = EntryKind.EXPENSE


class IncomeViewSet(_EntryViewSet):
    kind = EntryKind.INCOME


def _json(value):
    """Money as fixed 2-decimal strings, dates as ISO, like the rest of the API."""
    if isinstance(value, Decimal):
        return f"{value:.2f}"
    if isinstance(value, Date):
        return value.isoformat()
    if isinstance(value, dict):
        return {k: _json(v) for k, v in value.items()}
    if isinstance(value, list):
        return [_json(v) for v in value]
    return value


class ReportViewSet(TenantViewSet):
    required_permissions = {
        action: "reports.view"
        for action in ("summary", "daily", "sales", "collections", "other_income", "expenses")
    }

    def _range(self, request) -> tuple[Date, Date]:
        params = DateRangeSerializer(data=request.query_params)
        params.is_valid(raise_exception=True)
        today = timezone.localdate()
        date_from = params.validated_data.get("date_from") or today.replace(day=1)
        last_day = calendar.monthrange(date_from.year, date_from.month)[1]
        date_to = params.validated_data.get("date_to") or date_from.replace(day=last_day)
        if date_from > date_to:
            raise ValidationError({"date_to": ["End date must be after start date."]})
        return date_from, date_to

    @action(detail=False)
    def summary(self, request):
        return Response(_json(reports.summary(self.org, *self._range(request))))

    @action(detail=False)
    def daily(self, request):
        date_from, date_to = self._range(request)
        if (date_to - date_from).days >= MAX_DAILY_DAYS:
            raise ValidationError({"date_to": [f"Choose at most {MAX_DAILY_DAYS} days."]})
        return Response(_json(reports.daily(self.org, date_from, date_to)))

    # The rows behind each figure, for the same range (defaults as above). Each list uses the
    # queryset its figure is summed from, so the rows always add up to the figure.

    def _rows(self, queryset, serializer_class):
        page = self.paginate_queryset(queryset)
        return self.get_paginated_response(serializer_class(page, many=True).data)

    @action(detail=False)
    def sales(self, request):
        memos = (
            reports.sales_memos(self.org, *self._range(request))
            .with_balance()
            .select_related("created_by")
            .order_by("date", "memo_no")
        )
        return self._rows(memos, SalesMemoSerializer)

    @action(detail=False)
    def collections(self, request):
        payments = (
            reports.collections(self.org, *self._range(request))
            .select_related("invoice", "collected_on", "created_by")
            .order_by("paid_at", "id")
        )
        return self._rows(payments, CollectionSerializer)

    def _entries(self, request, kind: str):
        rows = reports.entries(self.org, kind, *self._range(request))
        params = EntryRowsQuerySerializer(data=request.query_params)
        params.is_valid(raise_exception=True)
        # A category breakdown line opens here: its rows add up to that line's amount.
        if category := params.validated_data.get("category"):
            rows = rows.filter(category_id=category)
        rows = rows.select_related("category", "created_by", "voided_by").order_by("date", "id")
        return self._rows(rows, EntrySerializer)

    @action(detail=False, url_path="other-income")
    def other_income(self, request):
        return self._entries(request, EntryKind.INCOME)

    @action(detail=False)
    def expenses(self, request):
        return self._entries(request, EntryKind.EXPENSE)
