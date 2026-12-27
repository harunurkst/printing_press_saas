from django.conf import settings
from django.contrib.auth.models import AbstractUser
from django.core.exceptions import ValidationError
from django.db import models
from django.db.models import Q
from django.db.models.functions import Lower


class BackupFrequency(models.TextChoices):
    """How often the backup email goes out; each one holds only its own day or week."""

    DAILY = "daily", "Daily"
    WEEKLY = "weekly", "Weekly"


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
    # Where the export of the press's data is emailed. Nothing is sent until the code
    # mailed to the address has been typed in (core.services).
    backup_email = models.EmailField(blank=True)
    backup_email_confirmed = models.BooleanField(default=False)
    # The owner's switch: off pauses the email and keeps the confirmed address.
    backup_email_enabled = models.BooleanField(default=True)
    backup_email_frequency = models.CharField(
        max_length=10, choices=BackupFrequency.choices, default=BackupFrequency.DAILY
    )
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(backup_email_confirmed=False) | ~Q(backup_email=""),
                name="organization_confirmed_backup_email_is_set",
            )
        ]

    def __str__(self) -> str:
        return self.name


class DefaultRole(models.TextChoices):
    """The roles every new press starts with. All but Owner can be changed or deleted."""

    OWNER = "owner", "Owner"
    MANAGER = "manager", "Manager"
    ACCOUNTANT = "accountant", "Accountant"
    STOREKEEPER = "storekeeper", "Storekeeper"
    STAFF = "staff", "Staff"


class Role(models.Model):
    """A press's own job title and what it may do. Changed only through core.services."""

    organization = models.ForeignKey(Organization, on_delete=models.PROTECT, related_name="roles")
    name = models.CharField(max_length=50)
    # Set on the default roles so the UI can translate their names; cleared by a rename.
    key = models.CharField(max_length=20, choices=DefaultRole.choices, blank=True)
    # Ignored for Owner, which always has everything (core.permissions).
    permissions = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint("organization", Lower("name"), name="role_name_unique_per_org"),
            models.UniqueConstraint(
                fields=["organization", "key"],
                condition=~Q(key=""),
                name="role_key_unique_per_org",
            ),
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def is_owner(self) -> bool:
        return self.key == DefaultRole.OWNER


class User(AbstractUser):
    # Null only for platform superusers, who work in Django admin, not the tenant API.
    organization = models.ForeignKey(
        Organization, on_delete=models.PROTECT, null=True, blank=True, related_name="users"
    )
    role = models.ForeignKey(
        Role, on_delete=models.PROTECT, null=True, blank=True, related_name="users"
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(is_superuser=True) | Q(organization__isnull=False),
                name="user_org_required_unless_superuser",
            ),
            models.CheckConstraint(
                condition=Q(is_superuser=True) | Q(role__isnull=False),
                name="user_role_required_unless_superuser",
            ),
        ]

    def clean(self) -> None:
        super().clean()
        if self.role and self.role.organization_id != self.organization_id:
            raise ValidationError({"role": "Choose a role of the user's own organization."})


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
