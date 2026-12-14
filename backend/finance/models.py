from django.conf import settings
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone

from core.models import PaymentMethod, TenantModel


class EntryKind(models.TextChoices):
    EXPENSE = "expense", "Expense"
    INCOME = "income", "Other income"


class Category(TenantModel):
    kind = models.CharField(max_length=10, choices=EntryKind.choices)
    name = models.CharField(max_length=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["kind", "name"]
        verbose_name_plural = "categories"
        constraints = [
            models.UniqueConstraint(
                "organization", "kind", Lower("name"), name="finance_category_unique_per_org_kind"
            )
        ]

    def __str__(self) -> str:
        return self.name


class Entry(TenantModel):
    """An expense or a non-memo income. Never edited or deleted; mistakes are voided."""

    kind = models.CharField(max_length=10, choices=EntryKind.choices)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="entries")
    date = models.DateField(default=timezone.localdate)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    method = models.CharField(max_length=10, choices=PaymentMethod.choices)
    note = models.CharField(max_length=255, blank=True)
    voided_at = models.DateTimeField(null=True, blank=True)
    voided_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, blank=True, related_name="+"
    )
    void_reason = models.CharField(max_length=255, blank=True)

    class Meta:
        ordering = ["-date", "-id"]
        verbose_name_plural = "entries"
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="finance_entry_amount_gt_0")
        ]
        indexes = [models.Index(fields=["organization", "kind", "date"])]

    def __str__(self) -> str:
        return f"{self.get_kind_display()} {self.amount} on {self.date}"
