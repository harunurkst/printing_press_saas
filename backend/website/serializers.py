import re

from django.conf import settings
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from core.models import Organization
from core.validators import normalize_mobile
from website.models import Category, ImageFit, Item, ItemKind, Website
from website.texts import LANGUAGES, MAX_TEXT_LENGTH, TEXT_KEYS

MAX_PHOTO_BYTES = 5 * 1024 * 1024
PHOTO_FORMATS = {"JPEG", "PNG", "WEBP"}
MAX_PHONES = 6
_PHONE = re.compile(r"^\+?[0-9][0-9 -]{2,19}$")


def _image_url(field) -> str | None:
    return field.url if field else None


class PhotoSerializer(serializers.Serializer):
    image = serializers.ImageField()

    def validate_image(self, image):
        if image.size > MAX_PHOTO_BYTES:
            raise serializers.ValidationError("The photo is too big. Choose one under 5 MB.")
        # Django opened it with Pillow, so this is the real format, not the file name's.
        if getattr(image, "image", None) is None or image.image.format not in PHOTO_FORMATS:
            raise serializers.ValidationError("Choose a JPG, PNG or WebP photo.")
        return image


class WebsiteSerializer(serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()
    # Longer than the stored 11 digits: "+880 1712-345678" is accepted and shortened below.
    whatsapp = serializers.CharField(max_length=20, allow_blank=True, required=False)

    class Meta:
        model = Website
        fields = ["site_name", "logo_url", "phones", "whatsapp", "designer_count", "texts"]

    def get_logo_url(self, website) -> str | None:
        return _image_url(website.logo)

    def validate_site_name(self, value: str) -> str:
        return value.strip()

    def validate_designer_count(self, value: int) -> int:
        if value > 999:
            raise serializers.ValidationError("Enter a number up to 999.")
        return value

    def validate_phones(self, value) -> list[str]:
        if not isinstance(value, list) or not all(isinstance(p, str) for p in value):
            raise serializers.ValidationError("Send the phone numbers as a list.")
        phones = [p.strip() for p in value if p.strip()]
        if len(phones) > MAX_PHONES:
            raise serializers.ValidationError(f"Enter at most {MAX_PHONES} phone numbers.")
        for phone in phones:
            if not _PHONE.match(phone):
                raise serializers.ValidationError(
                    f"“{phone}” is not a phone number. Use digits only, e.g. 01712345678."
                )
        return phones

    def validate_whatsapp(self, value: str) -> str:
        if not value.strip():
            return ""
        try:
            return normalize_mobile(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc

    def validate_texts(self, value) -> dict[str, dict[str, str]]:
        """Only known keys; empty texts are dropped so the built-in wording shows."""
        if not isinstance(value, dict) or not set(value).issubset(LANGUAGES):
            raise serializers.ValidationError("Texts must be given per language (en, bn).")
        cleaned: dict[str, dict[str, str]] = {}
        for language, texts in value.items():
            if not isinstance(texts, dict) or not set(texts).issubset(TEXT_KEYS):
                raise serializers.ValidationError("Unknown text on the website.")
            kept = {}
            for key, text in texts.items():
                if not isinstance(text, str):
                    raise serializers.ValidationError("Each text must be words.")
                if len(text.strip()) > MAX_TEXT_LENGTH:
                    raise serializers.ValidationError(
                        f"Keep each text under {MAX_TEXT_LENGTH} letters."
                    )
                if text.strip():
                    kept[key] = text.strip()
            cleaned[language] = kept
        return cleaned


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name_en", "name_bn", "position", "is_active"]
        read_only_fields = ["position"]

    def validate_name_en(self, value: str) -> str:
        if not value.strip():
            raise serializers.ValidationError("Enter the English name.")
        return value.strip()

    def validate_name_bn(self, value: str) -> str:
        return value.strip()


class ItemSerializer(serializers.ModelSerializer):
    """Create takes kind and category; afterwards they are fixed (delete and add instead)."""

    kind = serializers.ChoiceField(choices=ItemKind.choices)
    category = serializers.IntegerField(source="category_id", required=False, allow_null=True)
    fit = serializers.ChoiceField(choices=ImageFit.choices, required=False)
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = Item
        fields = [
            "id",
            "kind",
            "category",
            "name_en",
            "name_bn",
            "image_url",
            "builtin_image",
            "fit",
            "white_background",
            "position",
            "is_active",
        ]
        read_only_fields = ["builtin_image", "position"]

    def get_fields(self):
        fields = super().get_fields()
        if self.instance is not None:
            fields["kind"].read_only = True
            fields["category"].read_only = True
        return fields

    def get_image_url(self, item) -> str | None:
        return _image_url(item.image)

    validate_name_en = CategorySerializer.validate_name_en
    validate_name_bn = CategorySerializer.validate_name_bn


class MoveSerializer(serializers.Serializer):
    direction = serializers.ChoiceField(choices=["up", "down"])


def public_organization() -> Organization | None:
    """The press whose website this server shows: SITE_ORGANIZATION_ID, or the only press."""
    presses = Organization.objects.filter(is_active=True)
    if settings.SITE_ORGANIZATION_ID is not None:
        return presses.filter(pk=settings.SITE_ORGANIZATION_ID).first()
    only = list(presses[:2])
    return only[0] if len(only) == 1 else None


def site_data(website: Website, *, editor: bool) -> dict:
    """The whole website in one object. Visitors get only what is switched on; the editor gets
    everything, with ids and on/off flags."""
    org_id = website.organization_id
    categories = Category.objects.filter(organization_id=org_id)
    items = Item.objects.filter(organization_id=org_id)
    if not editor:
        categories = categories.filter(is_active=True)
        items = items.filter(is_active=True)

    def item_data(item: Item) -> dict:
        data = ItemSerializer(item).data
        if not editor:
            for key in ("kind", "category", "position", "is_active"):
                data.pop(key)
        return data

    by_kind: dict[str, list[dict]] = {kind: [] for kind in ItemKind.values}
    by_category: dict[int | None, list[dict]] = {}
    for item in items:
        if item.kind == ItemKind.PRODUCT:
            by_category.setdefault(item.category_id, []).append(item_data(item))
        else:
            by_kind[item.kind].append(item_data(item))

    category_rows = []
    for category in categories:
        products = by_category.get(category.pk, [])
        if editor or products:  # visitors don't see empty headings
            row = CategorySerializer(category).data
            if not editor:
                row.pop("position")
                row.pop("is_active")
            category_rows.append({**row, "products": products})

    data = {
        **WebsiteSerializer(website).data,
        "hero": by_kind[ItemKind.HERO],
        "categories": category_rows,
        "printing": by_kind[ItemKind.PRINTING],
        "finishing": by_kind[ItemKind.FINISHING],
        "machines": by_kind[ItemKind.MACHINE],
    }
    if editor:
        press = public_organization()
        data["is_public"] = press is not None and press.pk == org_id
    return data
