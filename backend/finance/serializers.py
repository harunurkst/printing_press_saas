from decimal import Decimal

from django.db.models.functions import Lower
from rest_framework import serializers

from core.models import PaymentMethod
from finance.models import Category, Entry
from invoicing.models import Invoice, Payment, PaymentKind
from invoicing.serializers import money


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "kind", "name", "is_active"]

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None:  # kind is fixed once created
            fields["kind"].read_only = True
        return fields

    def validate(self, attrs):
        # On create both fields are required; on update kind is read-only and name optional.
        kind = self.instance.kind if self.instance else attrs["kind"]
        name = attrs.get("name", self.instance.name if self.instance else "").strip()
        org = self.context["request"].user.organization
        clash = (
            Category.objects.filter(organization=org, kind=kind)
            .annotate(n=Lower("name"))
            .filter(n=name.lower())
        )
        if self.instance:
            clash = clash.exclude(pk=self.instance.pk)
        if clash.exists():
            raise serializers.ValidationError({"name": ["This category already exists."]})
        attrs["name"] = name
        return attrs


class EntrySerializer(serializers.ModelSerializer):
    category = serializers.SerializerMethodField()
    is_void = serializers.SerializerMethodField()
    created_by = serializers.CharField(source="created_by.username", read_only=True)
    voided_by = serializers.CharField(source="voided_by.username", read_only=True, default=None)

    class Meta:
        model = Entry
        fields = [
            "id",
            "date",
            "category",
            "amount",
            "method",
            "note",
            "is_void",
            "void_reason",
            "voided_at",
            "voided_by",
            "created_by",
            "created_at",
        ]

    def get_category(self, entry: Entry) -> dict:
        return {"id": entry.category_id, "name": entry.category.name}

    def get_is_void(self, entry: Entry) -> bool:
        return entry.voided_at is not None


class EntryCreateSerializer(serializers.Serializer):
    category = serializers.IntegerField()
    amount = serializers.DecimalField(max_digits=12, decimal_places=2, min_value=Decimal("0.01"))
    method = serializers.ChoiceField(PaymentMethod.choices)
    date = serializers.DateField(required=False)
    note = serializers.CharField(required=False, allow_blank=True, default="", max_length=255)


class VoidSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=255)


class DateRangeSerializer(serializers.Serializer):
    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)

    def validate(self, attrs):
        if (
            attrs.get("date_from")
            and attrs.get("date_to")
            and attrs["date_from"] > attrs["date_to"]
        ):
            raise serializers.ValidationError({"date_to": ["End date must be after start date."]})
        return attrs


class EntryRowsQuerySerializer(DateRangeSerializer):
    """A report's expense or other-income rows, optionally of one category."""

    category = serializers.IntegerField(required=False, min_value=1)


class SalesMemoSerializer(serializers.ModelSerializer):
    """A memo counted in the report's sales figure."""

    # Annotated by Invoice.objects.with_balance(); never stored on the memo.
    paid = money(read_only=True)
    due = money(read_only=True)
    created_by = serializers.CharField(source="created_by.username", read_only=True, default=None)

    class Meta:
        model = Invoice
        fields = [
            "id",
            "memo_no",
            "date",
            "customer_name",
            "customer_mobile",
            "total",
            "paid",
            "due",
            "created_by",
            "created_at",
        ]


class CollectionSerializer(serializers.ModelSerializer):
    """A payment or refund counted in the report's collected figure; refunds are negative."""

    amount = serializers.SerializerMethodField()
    memo = serializers.SerializerMethodField()
    collected_on = serializers.SerializerMethodField()
    customer_name = serializers.CharField(source="invoice.customer_name", read_only=True)
    customer_mobile = serializers.CharField(source="invoice.customer_mobile", read_only=True)
    received_by = serializers.CharField(source="created_by.username", read_only=True, default=None)

    class Meta:
        model = Payment
        fields = [
            "id",
            "paid_at",
            "kind",
            "amount",
            "method",
            "memo",
            "collected_on",
            "customer_name",
            "customer_mobile",
            "received_by",
            "note",
        ]

    def get_amount(self, payment: Payment) -> str:
        signed = -payment.amount if payment.kind == PaymentKind.REFUND else payment.amount
        return f"{signed:.2f}"

    def get_memo(self, payment: Payment) -> dict:
        return {"id": payment.invoice_id, "memo_no": payment.invoice.memo_no}

    def get_collected_on(self, payment: Payment) -> dict | None:
        memo = payment.collected_on
        return None if memo is None else {"id": memo.pk, "memo_no": memo.memo_no}
