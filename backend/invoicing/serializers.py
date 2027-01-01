from decimal import Decimal
from typing import Any

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db.models.functions import Lower
from rest_framework import serializers

from core.validators import normalize_mobile
from invoicing import services
from invoicing.models import (
    ZERO,
    Channel,
    Customer,
    DueDateChange,
    Invoice,
    InvoiceChange,
    InvoiceItem,
    InvoiceStatus,
    OrderStatus,
    Payment,
    PaymentKind,
    PaymentMethod,
    Section,
)
from invoicing.services import CustomerInput, ItemInput


def money(**kwargs) -> serializers.DecimalField:
    return serializers.DecimalField(max_digits=12, decimal_places=2, **kwargs)


# --- reference data ------------------------------------------------------------------------


class SectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Section
        fields = ["id", "name", "is_active"]

    def validate_name(self, value: str) -> str:
        value = value.strip()
        org = self.context["request"].user.organization
        clash = Section.objects.filter(organization=org).annotate(n=Lower("name"))
        clash = clash.filter(n=value.lower())
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("A section with this name already exists.")
        return value


class CustomerSerializer(serializers.ModelSerializer):
    mobile = serializers.CharField(max_length=20)  # accepts +880/dashes; normalized below

    class Meta:
        model = Customer
        fields = ["id", "mobile", "name", "address", "created_at"]
        read_only_fields = ["created_at"]

    def validate_mobile(self, value: str) -> str:
        try:
            mobile = normalize_mobile(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages[0]) from None
        org = self.context["request"].user.organization
        clash = Customer.objects.filter(organization=org, mobile=mobile)
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError("A customer with this mobile already exists.")
        return mobile


class OpenMemoSerializer(serializers.ModelSerializer):
    due = money(read_only=True)

    class Meta:
        model = Invoice
        fields = ["id", "memo_no", "date", "due"]


class CustomerDetailSerializer(CustomerSerializer):
    total_due = money(read_only=True)
    open_memos = serializers.SerializerMethodField()

    class Meta(CustomerSerializer.Meta):
        fields = [*CustomerSerializer.Meta.fields, "total_due", "open_memos"]

    def get_open_memos(self, customer: Customer) -> Any:
        return OpenMemoSerializer(services.open_memos(customer), many=True).data


# --- invoice output ------------------------------------------------------------------------


def payment_status(invoice: Invoice) -> str:
    """`invoice` must come from Invoice.objects.with_balance() (adds paid/due)."""
    if invoice.status == InvoiceStatus.CANCELLED:
        return "cancelled"
    paid: Decimal = invoice.paid  # type: ignore[attr-defined]
    due: Decimal = invoice.due  # type: ignore[attr-defined]
    if due <= 0:
        return "paid"
    return "partial" if paid > 0 else "unpaid"


class InvoiceListSerializer(serializers.ModelSerializer):
    """Expects a queryset from Invoice.objects.with_balance()."""

    paid = money(read_only=True)
    due = money(read_only=True)
    payment_status = serializers.SerializerMethodField()
    sections = serializers.SerializerMethodField()

    class Meta:
        model = Invoice
        fields = [
            "id",
            "memo_no",
            "date",
            "customer_name",
            "customer_mobile",
            "sections",
            "total",
            "paid",
            "due",
            "payment_status",
            "status",
            "order_status",
            "delivery_date",
            "payment_due_date",
            "assigned_to",
            "channel",
        ]

    def get_payment_status(self, invoice: Invoice) -> str:
        return payment_status(invoice)

    def get_sections(self, invoice: Invoice) -> list[str]:
        """Section names in line order, each once. Needs items__section prefetched."""
        return list(dict.fromkeys(item.section.name for item in invoice.items.all()))


class ReminderSerializer(serializers.ModelSerializer):
    """Expects memos from services.payment_reminders()."""

    customer_due = money(read_only=True)

    class Meta:
        model = Invoice
        fields = [
            "id",
            "memo_no",
            "customer_id",
            "customer_name",
            "customer_mobile",
            "payment_due_date",
            "customer_due",
            "order_status",
        ]


class ReminderQuerySerializer(serializers.Serializer):
    no_date = serializers.BooleanField(default=False)


class DeliverySerializer(serializers.ModelSerializer):
    """A memo from services.delivery_reminders()."""

    class Meta:
        model = Invoice
        fields = [
            "id",
            "memo_no",
            "date",
            "customer_id",
            "customer_name",
            "customer_mobile",
            "delivery_date",
            "order_status",
            "assigned_to",
        ]


class DeliveryQuerySerializer(serializers.Serializer):
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    order_status = serializers.ChoiceField(OrderStatus.choices, required=False)

    def validate(self, attrs):
        if (
            attrs.get("date_from")
            and attrs.get("date_to")
            and attrs["date_from"] > attrs["date_to"]
        ):
            raise serializers.ValidationError({"date_to": ["End date must be after start date."]})
        return attrs


class CopiesQuerySerializer(serializers.Serializer):
    MAX_DAYS = 366

    date_from = serializers.DateField()
    date_to = serializers.DateField()

    def validate(self, attrs):
        days = (attrs["date_to"] - attrs["date_from"]).days
        if days < 0:
            raise serializers.ValidationError({"date_to": ["End date must be after start date."]})
        if days >= self.MAX_DAYS:
            raise serializers.ValidationError(
                {"date_to": [f"Choose at most {self.MAX_DAYS} days."]}
            )
        return attrs


class InvoiceItemSerializer(serializers.ModelSerializer):
    section = serializers.SerializerMethodField()

    class Meta:
        model = InvoiceItem
        fields = ["description", "section", "quantity", "unit_price", "line_total", "gsm"]

    def get_section(self, item: InvoiceItem) -> dict:
        return {"id": item.section_id, "name": item.section.name}


class PaymentSerializer(serializers.ModelSerializer):
    received_by = serializers.CharField(source="created_by.username", read_only=True)
    collected_on_memo = serializers.IntegerField(
        source="collected_on.memo_no", read_only=True, default=None
    )

    class Meta:
        model = Payment
        fields = [
            "id",
            "kind",
            "amount",
            "method",
            "paid_at",
            "note",
            "received_by",
            "collected_on_memo",
        ]


class DueDateChangeSerializer(serializers.ModelSerializer):
    changed_by = serializers.CharField(source="created_by.username", read_only=True)
    changed_at = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = DueDateChange
        fields = ["id", "old_date", "new_date", "changed_at", "changed_by"]


class InvoiceChangeSerializer(serializers.ModelSerializer):
    changed_by = serializers.CharField(source="created_by.username", read_only=True)
    changed_at = serializers.DateTimeField(source="created_at", read_only=True)

    class Meta:
        model = InvoiceChange
        fields = ["id", "changes", "changed_at", "changed_by"]


def payment_history(invoice: Invoice) -> list[dict]:
    """Every payment taken on or for this memo, oldest first.

    `remaining_due` is this memo's due after that payment (against its current total).
    `for_memo` marks money taken here that paid off an older memo, which leaves this due as is.
    """
    own = list(invoice.payments.all())
    rows = sorted([*own, *invoice.collections.all()], key=lambda p: (p.paid_at, p.pk))
    remaining = invoice.total
    history = []
    for payment in rows:
        for_memo = None if payment.invoice_id == invoice.pk else payment.invoice.memo_no
        if for_memo is None:
            refund = payment.kind == PaymentKind.REFUND
            remaining += payment.amount if refund else -payment.amount
        history.append(
            {
                **PaymentSerializer(payment).data,
                "for_memo": for_memo,
                "remaining_due": None if for_memo else money().to_representation(remaining),
            }
        )
    return history


class PreviousMemoSerializer(serializers.ModelSerializer):
    """Expects memos from services.previous_memos()."""

    carried = money(read_only=True)
    due = money(read_only=True)

    class Meta:
        model = Invoice
        fields = ["id", "memo_no", "date", "carried", "due"]


class InvoiceDetailSerializer(InvoiceListSerializer):
    customer = serializers.SerializerMethodField()
    items = InvoiceItemSerializer(many=True, read_only=True)
    payments = serializers.SerializerMethodField()
    due_date_changes = DueDateChangeSerializer(many=True, read_only=True)
    created_by = serializers.CharField(source="created_by.username", read_only=True)
    cancelled_by = serializers.CharField(
        source="cancelled_by.username", read_only=True, default=None
    )

    class Meta(InvoiceListSerializer.Meta):
        fields = [
            "id",
            "memo_no",
            "date",
            "customer",
            "sections",
            "items",
            "subtotal",
            "discount",
            "total",
            "paid",
            "due",
            "payment_status",
            "payments",
            "due_date_changes",
            "status",
            "order_status",
            "delivery_date",
            "payment_due_date",
            "assigned_to",
            "channel",
            "note",
            "cancel_reason",
            "cancelled_at",
            "cancelled_by",
            "created_by",
            "created_at",
        ]

    def to_representation(self, invoice: Invoice) -> dict:
        data = super().to_representation(invoice)
        memos = services.previous_memos(invoice)
        previous = sum((m.carried for m in memos), ZERO)  # type: ignore[attr-defined]
        unpaid = sum((m.due for m in memos), ZERO)  # type: ignore[attr-defined]
        paid: Decimal = invoice.paid  # type: ignore[attr-defined]
        due: Decimal = invoice.due  # type: ignore[attr-defined]
        latest = services.latest_due_memo(invoice)
        amount = money().to_representation
        return {
            **data,
            "latest_due_memo": {"id": latest.pk, "memo_no": latest.memo_no} if latest else None,
            "previous_memos": PreviousMemoSerializer(memos, many=True).data,
            "previous_due": amount(previous),
            # This memo plus what was brought forward, what has been taken towards that, and
            # what is still to collect.
            "payable": amount(invoice.total + previous),
            "received": amount(paid + previous - unpaid),
            "balance": amount(due + unpaid),
        }

    def get_payments(self, invoice: Invoice) -> list[dict]:
        return payment_history(invoice)

    def get_customer(self, invoice: Invoice) -> dict:
        # The snapshot taken when the memo was issued, not the customer's current details.
        return {
            "id": invoice.customer_id,
            "mobile": invoice.customer_mobile,
            "name": invoice.customer_name,
            "address": invoice.customer_address,
        }


# --- invoice input (shape only; business rules live in invoicing.services) ------------------


class ItemInputSerializer(serializers.Serializer):
    description = serializers.CharField(max_length=255)
    # Either quantity + unit_price, or line_total (see services._line_total).
    quantity = serializers.DecimalField(
        max_digits=12,
        decimal_places=3,
        min_value=Decimal("0.001"),
        required=False,
        allow_null=True,
    )
    unit_price = money(min_value=Decimal("0"), required=False, allow_null=True)
    line_total = money(min_value=Decimal("0"), required=False, allow_null=True)
    section = serializers.IntegerField()
    gsm = serializers.IntegerField(min_value=1, max_value=32767, required=False, allow_null=True)


class CustomerInputSerializer(serializers.Serializer):
    mobile = serializers.CharField(max_length=20)
    name = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    address = serializers.CharField(required=False, allow_blank=True, default="")


class _InvoiceWriteSerializer(serializers.Serializer):
    # DRF passes max_length to the ListSerializer; the stubs don't know that.
    items = ItemInputSerializer(many=True, allow_empty=False, max_length=100)  # type: ignore[call-arg]
    discount = money(min_value=Decimal("0"), default=Decimal("0"))
    note = serializers.CharField(required=False, allow_blank=True, default="", max_length=2000)
    delivery_date = serializers.DateField(required=False, allow_null=True, default=None)
    payment_due_date = serializers.DateField(required=False, allow_null=True, default=None)

    assigned_to = serializers.CharField(
        required=False, allow_blank=True, default="", max_length=100
    )
    channel = serializers.ChoiceField(Channel.choices, required=False, allow_blank=True, default="")

    def items_input(self) -> list[ItemInput]:
        return [
            ItemInput(
                description=i["description"],
                quantity=i.get("quantity"),
                unit_price=i.get("unit_price"),
                section_id=i["section"],
                gsm=i.get("gsm"),
                line_total=i.get("line_total"),
            )
            for i in self.validated_data["items"]
        ]

    def common_kwargs(self) -> dict:
        d = self.validated_data
        return {
            "items": self.items_input(),
            "discount": d["discount"],
            "note": d["note"],
            "delivery_date": d["delivery_date"],
            "payment_due_date": d["payment_due_date"],
            "assigned_to": d["assigned_to"],
            "channel": d["channel"],
        }


class InvoiceCreateSerializer(_InvoiceWriteSerializer):
    customer = CustomerInputSerializer()
    date = serializers.DateField(required=False)
    advance_amount = money(min_value=Decimal("0"), default=Decimal("0"))
    advance_method = serializers.ChoiceField(PaymentMethod.choices, default=PaymentMethod.CASH)

    def service_kwargs(self) -> dict:
        d = self.validated_data
        return {
            **self.common_kwargs(),
            "customer": CustomerInput(**d["customer"]),
            "date": d.get("date"),
            "advance": d["advance_amount"],
            "advance_method": d["advance_method"],
        }


class InvoiceUpdateSerializer(_InvoiceWriteSerializer):
    date = serializers.DateField()

    def service_kwargs(self) -> dict:
        return {**self.common_kwargs(), "date": self.validated_data["date"]}


class PaymentCreateSerializer(serializers.Serializer):
    amount = money(min_value=Decimal("0.01"))
    method = serializers.ChoiceField(PaymentMethod.choices)
    note = serializers.CharField(required=False, allow_blank=True, default="", max_length=255)
    next_due_date = serializers.DateField(required=False, allow_null=True, default=None)


class PaymentDueDateSerializer(serializers.Serializer):
    payment_due_date = serializers.DateField(allow_null=True)


class OrderStatusSerializer(serializers.Serializer):
    order_status = serializers.ChoiceField(OrderStatus.choices)


class CancelSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=1000)
    refund_method = serializers.ChoiceField(PaymentMethod.choices, default=PaymentMethod.CASH)
