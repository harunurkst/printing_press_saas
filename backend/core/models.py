from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.db import models
from django.db.models import Q


class Organization(models.Model):
    """A tenant: one printing press."""

    name = models.CharField(max_length=200)
    address = models.TextField(blank=True)
    # Free text printed on memos; may hold several numbers, e.g. "01711-000000, 02-9661234".
    phone = models.CharField(max_length=100, blank=True)
    # The rest of the memo header and footer; a blank one is left off the print.
    tagline = models.CharField(max_length=200, blank=True)
    proprietor = models.CharField(max_length=200, blank=True)
    email = models.EmailField(blank=True)
    facebook = models.CharField(max_length=200, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self) -> str:
        return self.name


class Role(models.TextChoices):
    OWNER = "owner", "Owner"
    MANAGER = "manager", "Manager"
    ACCOUNTANT = "accountant", "Accountant"
    STOREKEEPER = "storekeeper", "Storekeeper"
    STAFF = "staff", "Staff"


class User(AbstractUser):
    # Null only for platform superusers, who work in Django admin, not the tenant API.
    organization = models.ForeignKey(
        Organization, on_delete=models.PROTECT, null=True, blank=True, related_name="users"
    )
    role = models.CharField(max_length=20, choices=Role.choices, default=Role.STAFF)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(is_superuser=True) | Q(organization__isnull=False),
                name="user_org_required_unless_superuser",
            )
        ]


class PaymentMethod(models.TextChoices):
    CASH = "cash", "Cash"
    BKASH = "bkash", "bKash"
    NAGAD = "nagad", "Nagad"
    BANK = "bank", "Bank"


class TenantModel(models.Model):
    """Base for every business model. Rows always belong to exactly one organization."""

    organization = models.ForeignKey(Organization, on_delete=models.PROTECT, related_name="+")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, null=True, related_name="+"
    )

    class Meta:
        abstract = True
