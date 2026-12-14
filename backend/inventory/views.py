from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response

from core.views import TenantViewSet
from inventory import services
from inventory.filters import StockItemFilter, StockMovementFilter
from inventory.models import StockItem, StockMovement
from inventory.serializers import (
    AdjustSerializer,
    StockInSerializer,
    StockItemSerializer,
    StockMovementSerializer,
    StockOutSerializer,
)


class StockItemViewSet(
    TenantViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
):
    queryset = StockItem.objects.with_on_hand()
    serializer_class = StockItemSerializer
    filterset_class = StockItemFilter
    required_permissions = {
        "list": "stock.view",
        "retrieve": "stock.view",
        "create": "stock.edit",
        "update": "stock.edit",
        "partial_update": "stock.edit",
        "stock_in": "stock.edit",
        "stock_out": "stock.edit",
        "adjust": "stock.edit",
    }

    def _reload(self, serializer):
        # Re-read so the response carries the on_hand / is_low annotations.
        serializer.instance = self.get_queryset().get(pk=serializer.instance.pk)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._reload(serializer)

    def perform_update(self, serializer):
        serializer.save()
        self._reload(serializer)

    def _move(self, request, input_class, service):
        item = self.get_object()  # another tenant's item -> 404
        data = input_class(data=request.data)
        data.is_valid(raise_exception=True)
        movement = service(self.org, request.user, item.pk, **data.validated_data)
        return Response(StockMovementSerializer(movement).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="stock-in")
    def stock_in(self, request, pk=None):
        return self._move(request, StockInSerializer, services.record_stock_in)

    @action(detail=True, methods=["post"], url_path="stock-out")
    def stock_out(self, request, pk=None):
        return self._move(request, StockOutSerializer, services.record_stock_out)

    @action(detail=True, methods=["post"])
    def adjust(self, request, pk=None):
        return self._move(request, AdjustSerializer, services.adjust_stock)


class StockMovementViewSet(TenantViewSet, mixins.ListModelMixin, mixins.RetrieveModelMixin):
    queryset = StockMovement.objects.select_related("item", "created_by")
    serializer_class = StockMovementSerializer
    filterset_class = StockMovementFilter
    required_permissions = {"list": "stock.view", "retrieve": "stock.view"}
