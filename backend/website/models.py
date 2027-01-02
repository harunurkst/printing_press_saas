"""What the public website shows: one Website row per press plus its lists of items.

Text left blank falls back to the built-in wording in the frontend's message files, so a press
only types what it wants different.
"""

import uuid
from pathlib import Path

from django.db import models
from django.db.models import Q

from core.models import TenantModel


def upload_path(instance: "TenantModel", filename: str) -> str:
    # A random name: the visitor's file name can hold personal data or odd characters.
    ext = Path(filename).suffix.lower()[:5]
    return f"website/{instance.organization_id}/{uuid.uuid4().hex}{ext}"


class Website(TenantModel):
    site_name = models.CharField(max_length=100, blank=True)
    logo = models.ImageField(upload_to=upload_path, blank=True)
    phones = models.JSONField(default=list, blank=True)
    whatsapp = models.CharField(max_length=11, blank=True)
    designer_count = models.PositiveSmallIntegerField(default=0)
    # {"en": {"landing.hero.title": "..."}, "bn": {...}}; keys are listed in website/texts.py.
    texts = models.JSONField(default=dict, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["organization"], name="website_one_per_org"),
        ]

    def __str__(self) -> str:
        return self.site_name or f"Website of press #{self.organization_id}"


class Category(TenantModel):
    """A heading in the products section."""

    name_en = models.CharField(max_length=100)
    name_bn = models.CharField(max_length=100, blank=True)
    position = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position", "id"]
        verbose_name_plural = "categories"

    def __str__(self) -> str:
        return self.name_en


class ItemKind(models.TextChoices):
    HERO = "hero", "Photo at the top"
    PRODUCT = "product", "Product"
    PRINTING = "printing", "Printing service"
    FINISHING = "finishing", "Finishing service"
    MACHINE = "machine", "Machine"


class ImageFit(models.TextChoices):
    COVER = "cover", "Fill the tile"
    CONTAIN = "contain", "Show the whole photo"


class Item(TenantModel):
    kind = models.CharField(max_length=10, choices=ItemKind.choices)
    # Only products sit in a category.
    category = models.ForeignKey(
        Category, on_delete=models.PROTECT, null=True, blank=True, related_name="items"
    )
    name_en = models.CharField(max_length=200)
    name_bn = models.CharField(max_length=200, blank=True)
    image = models.ImageField(upload_to=upload_path, blank=True)
    # One of the photos bundled with the frontend (frontend/src/features/landing/images),
    # used until the press uploads its own.
    builtin_image = models.CharField(max_length=50, blank=True)
    fit = models.CharField(max_length=10, choices=ImageFit.choices, default=ImageFit.COVER)
    white_background = models.BooleanField(default=False)
    position = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position", "id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(kind=ItemKind.PRODUCT, category__isnull=False)
                | (~Q(kind=ItemKind.PRODUCT) & Q(category__isnull=True)),
                name="website_item_category_only_for_products",
            ),
        ]

    def __str__(self) -> str:
        return self.name_en
