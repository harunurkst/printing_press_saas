from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.response import Response

from core.views import TenantViewSet
from invoicing import services
from invoicing.filters import CustomerFilter, InvoiceFilter
from invoicing.models import Customer, Invoice, InvoiceChange, Section
from invoicing.serializers import (
    CancelSerializer,
    CopiesQuerySerializer,
    CustomerDetailSerializer,
    CustomerSerializer,
    DeliveryQuerySerializer,
    DeliverySerializer,
    InvoiceChangeSerializer,
    InvoiceCreateSerializer,
    InvoiceDetailSerializer,
    InvoiceListSerializer,
    InvoiceUpdateSerializer,
    OrderStatusSerializer,
    PaymentCreateSerializer,
    PaymentDueDateSerializer,
    ReminderQuerySerializer,
    ReminderSerializer,
    SectionSerializer,
)


class SectionViewSet(
    TenantViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
):
    queryset = Section.objects.all()
    serializer_class = SectionSerializer
    filterset_fields = ["is_active"]
    required_permissions = {
        "list": "invoice.view",
        "retrieve": "invoice.view",
        "create": "settings.manage",
        "update": "settings.manage",
        "partial_update": "settings.manage",
    }


class CustomerViewSet(
    TenantViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
):
    queryset = Customer.objects.all()
    serializer_class = CustomerSerializer
    filterset_class = CustomerFilter
    required_permissions = {
        "list": "customer.view",
        "retrieve": "customer.view",
        "create": "customer.edit",
        "update": "customer.edit",
        "partial_update": "customer.edit",
        "invoices": "invoice.view",
    }

    def retrieve(self, request, *args, **kwargs):
        customer = self.get_object()
        customer.total_due = services.customer_due(customer)
        return Response(CustomerDetailSerializer(customer, context={"request": request}).data)

    @action(detail=True)
    def invoices(self, request, pk=None):
        customer = self.get_object()
        qs = (
            Invoice.objects.with_balance()
            .filter(organization=self.org, customer=customer)
            .prefetch_related("items__section")
        )
        page = self.paginate_queryset(qs)
        return self.get_paginated_response(InvoiceListSerializer(page, many=True).data)


class InvoiceViewSet(TenantViewSet, mixins.ListModelMixin, mixins.RetrieveModelMixin):
    filterset_class = InvoiceFilter
    required_permissions = {
        "list": "invoice.view",
        "retrieve": "invoice.view",
        "create": "invoice.create",
        "update": "invoice.edit",
        "reminders": "invoice.reminders",
        "deliveries": "invoice.reminders",
        "payments": "invoice.pay",
        "payment_due_date": "invoice.pay",
        "cancel": "invoice.cancel",
        "order_status": "invoice.status",
        "history": "invoice.history",
        "copies": "data.export",
    }

    def get_queryset(self):
        qs = Invoice.objects.with_balance().filter(organization=self.org)
        if self.action == "list":
            return qs.prefetch_related("items__section")
        return qs.select_related("customer", "created_by", "cancelled_by").prefetch_related(
            "items__section",
            "payments__created_by",
            "payments__collected_on",
            "collections__created_by",
            "collections__collected_on",
            "collections__invoice",
            "due_date_changes__created_by",
        )

    def get_serializer_class(self):
        return InvoiceListSerializer if self.action == "list" else InvoiceDetailSerializer

    def _detail(self, invoice_id: int, status_code=status.HTTP_200_OK) -> Response:
        invoice = self.get_queryset().get(pk=invoice_id)
        return Response(InvoiceDetailSerializer(invoice).data, status=status_code)

    def _valid(self, serializer_class):
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer

    def create(self, request):
        data = self._valid(InvoiceCreateSerializer)
        invoice = services.create_invoice(self.org, request.user, **data.service_kwargs())
        return self._detail(invoice.pk, status.HTTP_201_CREATED)

    def update(self, request, pk=None):
        invoice = self.get_object()  # 404 for other tenants before any work
        data = self._valid(InvoiceUpdateSerializer)
        services.update_invoice(self.org, request.user, invoice.pk, **data.service_kwargs())
        return self._detail(invoice.pk)

    @action(detail=True)
    def history(self, request, pk=None):
        """What was changed on this memo, newest first."""
        invoice = self.get_object()
        changes = InvoiceChange.objects.filter(
            organization=self.org, invoice=invoice
        ).select_related("created_by")
        page = self.paginate_queryset(changes)
        return self.get_paginated_response(InvoiceChangeSerializer(page, many=True).data)

    @action(detail=False)
    def copies(self, request):
        """Every memo dated in a range, in full and oldest first, to save as one PDF."""
        query = CopiesQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        dates = (query.validated_data["date_from"], query.validated_data["date_to"])
        memos = self.get_queryset().filter(date__range=dates).order_by("date", "memo_no")
        # The single-memo serializer, queries per memo and all: a copy must show exactly the
        # figures its own print does (previous dues are derived per memo). Pages keep it bounded.
        page = self.paginate_queryset(memos)
        return self.get_paginated_response(InvoiceDetailSerializer(page, many=True).data)

    @action(detail=False)
    def reminders(self, request):
        """Who to ask for money now: one memo per customer, always their newest unpaid one."""
        query = ReminderQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        memos = services.payment_reminders(self.org, **query.validated_data)
        page = self.paginate_queryset(memos)
        return self.get_paginated_response(ReminderSerializer(page, many=True).data)

    @action(detail=False)
    def deliveries(self, request):
        """Jobs promised for delivery that are overdue or close, so none is missed."""
        query = DeliveryQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        memos = services.delivery_reminders(self.org, **query.validated_data)
        page = self.paginate_queryset(memos)
        return self.get_paginated_response(DeliverySerializer(page, many=True).data)

    @action(detail=True, methods=["post"])
    def payments(self, request, pk=None):
        invoice = self.get_object()
        data = self._valid(PaymentCreateSerializer).validated_data
        services.add_payment(self.org, request.user, invoice.pk, **data)
        return self._detail(invoice.pk, status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], url_path="payment-due-date")
    def payment_due_date(self, request, pk=None):
        invoice = self.get_object()
        data = self._valid(PaymentDueDateSerializer).validated_data
        services.set_payment_due_date(
            self.org, request.user, invoice.pk, date=data["payment_due_date"]
        )
        return self._detail(invoice.pk)

    @action(detail=True, methods=["post"], url_path="order-status")
    def order_status(self, request, pk=None):
        invoice = self.get_object()
        data = self._valid(OrderStatusSerializer).validated_data
        services.set_order_status(self.org, request.user, invoice.pk, status=data["order_status"])
        return self._detail(invoice.pk)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        invoice = self.get_object()
        data = self._valid(CancelSerializer).validated_data
        services.cancel_invoice(self.org, request.user, invoice.pk, **data)
        return self._detail(invoice.pk)
