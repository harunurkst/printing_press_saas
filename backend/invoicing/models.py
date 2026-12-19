from decimal import Decimal

from django.conf import settings
from django.db import models
from django.db.models import Case, DecimalField, F, OuterRef, Q, Subquery, Sum, Value, When
from django.db.models.functions import Coalesce, Lower
from django.utils import timezone

from core.models import PaymentMethod, TenantModel

ZERO = Decimal("0.00")


def money_field(**kwargs) -> models.DecimalField:
    return models.DecimalField(max_digits=12, decimal_places=2, **kwargs)


def quantity_field(**kwargs) -> models.DecimalField:
    return models.DecimalField(max_digits=12, decimal_places=3, **kwargs)


class Section(TenantModel):
    """A department of the press (Offset, Digital, Binding...)."""

    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                "organization", Lower("name"), name="section_name_unique_per_org"
            )
        ]

    def __str__(self) -> str:
        return self.name


class Customer(TenantModel):
    mobile = models.CharField(max_length=11)  # normalized 01XXXXXXXXX; main identifier
    name = models.CharField(max_length=200)
    address = models.TextField(blank=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "mobile"], name="customer_mobile_unique_per_org"
            )
        ]

    def __str__(self) -> str:
        return f"{self.name} ({self.mobile})"


class InvoiceStatus(models.TextChoices):
    ACTIVE = "active", "Active"
    CANCELLED = "cancelled", "Cancelled"


class OrderStatus(models.TextChoices):
    """Where the job is in the press. Separate from InvoiceStatus, which is about money."""

    PENDING = "pending", "Pending"
    WORKING = "working", "Working"
    READY = "ready", "Ready"
    DELIVERED = "delivered", "Delivered"


class Channel(models.TextChoices):
    """How the order came in; optional."""

    ONLINE = "online", "Online"
    OFFLINE = "offline", "Offline"


def signed_amount() -> Case:
    """Payment amount with refunds negative, for summing net paid."""
    return Case(When(kind=PaymentKind.REFUND, then=-F("amount")), default=F("amount"))


class InvoiceQuerySet(models.QuerySet):
    def with_balance(self):
        """Annotate `paid` (payments - refunds) and `due` (total - paid). Never stored."""
        net = (
            Payment.objects.filter(invoice=OuterRef("pk"))
            .values("invoice")
            .annotate(s=Sum(signed_amount()))
            .values("s")
        )
        money = DecimalField(max_digits=12, decimal_places=2)
        return self.annotate(
            paid=Coalesce(Subquery(net, output_field=money), Value(ZERO), output_field=money)
        ).annotate(due=F("total") - F("paid"))


class Invoice(TenantModel):
    """A cash memo. Totals are computed by invoicing.services; due is derived from payments."""

    memo_no = models.PositiveIntegerField()
    date = models.DateField(default=timezone.localdate)
    customer = models.ForeignKey(Customer, on_delete=models.PROTECT, related_name="invoices")
    # Snapshot at creation so old memos print as issued, even after the customer changes.
    customer_name = models.CharField(max_length=200)
    customer_mobile = models.CharField(max_length=11)
    customer_address = models.TextField(blank=True)
    # Dates promised to the customer; both optional.
    delivery_date = models.DateField(null=True, blank=True)
    payment_due_date = models.DateField(null=True, blank=True)
    order_status = models.CharField(
        max_length=10, choices=OrderStatus.choices, default=OrderStatus.PENDING
    )
    # Typed by hand (workers need no login); blank = nobody in particular.
    assigned_to = models.CharField(max_length=100, blank=True)
    channel = models.CharField(max_length=10, choices=Channel.choices, blank=True)
    subtotal = money_field()
    discount = money_field(default=ZERO)
    total = money_field()
    note = models.TextField(blank=True)
    status = models.CharField(
        max_length=10, choices=InvoiceStatus.choices, default=InvoiceStatus.ACTIVE
    )
    cancel_reason = models.TextField(blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    cancelled_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )

    objects = InvoiceQuerySet.as_manager()

    class Meta:
        ordering = ["-memo_no"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "memo_no"], name="invoice_memo_no_unique_per_org"
            ),
            models.CheckConstraint(condition=Q(discount__gte=0), name="invoice_discount_gte_0"),
            models.CheckConstraint(condition=Q(total__gte=0), name="invoice_total_gte_0"),
            models.CheckConstraint(
                condition=Q(total=F("subtotal") - F("discount")),
                name="invoice_total_is_subtotal_minus_discount",
            ),
        ]
        indexes = [
            models.Index(fields=["organization", "date"]),
            models.Index(fields=["organization", "customer_mobile"]),
            models.Index(fields=["organization", "order_status"]),
        ]

    def __str__(self) -> str:
        return f"Memo #{self.memo_no}"


class InvoiceItem(models.Model):
    """Child of Invoice; only ever reached through its (tenant-scoped) invoice."""

    invoice = models.ForeignKey(Invoice, on_delete=models.CASCADE, related_name="items")
    position = models.PositiveSmallIntegerField()
    section = models.ForeignKey(Section, on_delete=models.PROTECT, related_name="items")
    description = models.CharField(max_length=255)
    # A line is priced either as quantity x unit_price, or by a total typed in by hand:
    # then unit_price is null and quantity is optional.
    quantity = models.DecimalField(max_digits=12, decimal_places=3, null=True, blank=True)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2, null=True, blank=True)
    line_total = money_field()
    gsm = models.PositiveSmallIntegerField(null=True, blank=True)  # paper weight, optional

    class Meta:
        ordering = ["position"]
        constraints = [
            models.CheckConstraint(condition=Q(quantity__gt=0), name="item_quantity_gt_0"),
            models.CheckConstraint(condition=Q(unit_price__gte=0), name="item_unit_price_gte_0"),
            models.CheckConstraint(
                condition=Q(unit_price__isnull=True) | Q(quantity__isnull=False),
                name="item_rate_needs_quantity",
            ),
            models.CheckConstraint(condition=Q(line_total__gte=0), name="item_line_total_gte_0"),
            models.CheckConstraint(
                condition=Q(gsm__isnull=True) | Q(gsm__gte=1), name="item_gsm_null_or_gte_1"
            ),
        ]

    def __str__(self) -> str:
        return self.description


class PaymentKind(models.TextChoices):
    PAYMENT = "payment", "Payment"
    REFUND = "refund", "Refund"


class Payment(TenantModel):
    """Money received for (or refunded from) an invoice. Never edited or deleted."""

    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="payments")
    kind = models.CharField(max_length=10, choices=PaymentKind.choices, default=PaymentKind.PAYMENT)
    amount = money_field()
    method = models.CharField(max_length=10, choices=PaymentMethod.choices)
    paid_at = models.DateTimeField(default=timezone.now)
    note = models.CharField(max_length=255, blank=True)
    # Set when the money was taken on a newer memo but paid off this older one.
    collected_on = models.ForeignKey(
        Invoice, on_delete=models.PROTECT, null=True, blank=True, related_name="collections"
    )

    class Meta:
        ordering = ["paid_at", "id"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="payment_amount_gt_0")
        ]
        indexes = [models.Index(fields=["organization", "paid_at"])]


class DueDateChange(TenantModel):
    """One change of a memo's promised payment date. `created_by`/`created_at` say who and when."""

    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="due_date_changes")
    old_date = models.DateField(null=True, blank=True)
    new_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["created_at", "id"]

    def __str__(self) -> str:
        return f"{self.old_date} -> {self.new_date}"


class InvoiceChange(TenantModel):
    """One saved change of a memo. Never edited or deleted.

    `changes` is a list of {"field", "old", "new"}; values are copies (not foreign keys), so
    they still read correctly after sections are renamed or lines replaced.
    """

    invoice = models.ForeignKey(Invoice, on_delete=models.PROTECT, related_name="changes")
    changes = models.JSONField()

    class Meta:
        ordering = ["-created_at", "-id"]

    def __str__(self) -> str:
        return f"{self.invoice} changed"
