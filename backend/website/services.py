"""Every write to a press's website that is more than a plain edit: adding rows at the end of
a list, moving them, deleting them and their photos, and the starting content."""

from typing import Literal

from django.core.files.uploadedfile import UploadedFile
from django.db import transaction
from django.db.models import Max

from core.exceptions import BusinessError
from core.models import Organization, User
from website import defaults
from website.models import Category, Item, ItemKind, Website

Direction = Literal["up", "down"]


def _delete_file_after_commit(field) -> None:
    """Remove an uploaded photo once the row that pointed at it is saved or gone.

    After commit, so a rolled-back change never leaves a row pointing at a missing file.
    """
    if field:
        storage, name = field.storage, field.name
        transaction.on_commit(lambda: storage.delete(name))


@transaction.atomic
def website_for(org: Organization) -> Website:
    """The press's website, created with the starting content the first time it is needed."""
    # Locks the press so two first visits don't both create it.
    Organization.objects.select_for_update(no_key=True).get(pk=org.pk)
    defaults.seed(org, Website=Website, Category=Category, Item=Item)
    return Website.objects.get(organization=org)


def _next_position(org: Organization, rows) -> int:
    """The position after the last row. Locks the press so two adds don't take the same one."""
    Organization.objects.select_for_update(no_key=True).get(pk=org.pk)
    top = rows.aggregate(top=Max("position"))["top"]
    return 0 if top is None else top + 1


@transaction.atomic
def add_category(org: Organization, user: User, *, name_en: str, name_bn: str = "") -> Category:
    position = _next_position(org, Category.objects.filter(organization=org))
    return Category.objects.create(
        organization=org, created_by=user, name_en=name_en, name_bn=name_bn, position=position
    )


@transaction.atomic
def add_item(
    org: Organization,
    user: User,
    *,
    kind: str,
    name_en: str,
    name_bn: str = "",
    category_id: int | None = None,
    fit: str = "cover",
    white_background: bool = False,
) -> Item:
    category = None
    if kind == ItemKind.PRODUCT:
        if category_id is None:
            raise BusinessError("Choose the category this product belongs to.", field="category")
        category = Category.objects.get(organization=org, pk=category_id)
    elif category_id is not None:
        raise BusinessError("Only products belong to a category.", field="category")
    group = Item.objects.filter(organization=org, kind=kind, category=category)
    return Item.objects.create(
        organization=org,
        created_by=user,
        kind=kind,
        category=category,
        name_en=name_en,
        name_bn=name_bn,
        fit=fit,
        white_background=white_background,
        position=_next_position(org, group),
    )


def _move(rows, pk: int, direction: Direction) -> None:
    """Swap row `pk` with its neighbour, then number the list 0, 1, 2… again."""
    ordered = list(rows.select_for_update().order_by("position", "id"))
    index = next(i for i, row in enumerate(ordered) if row.pk == pk)
    other = index - 1 if direction == "up" else index + 1
    if 0 <= other < len(ordered):
        ordered[index], ordered[other] = ordered[other], ordered[index]
    for position, row in enumerate(ordered):
        row.position = position
    rows.model.objects.bulk_update(ordered, ["position"])


@transaction.atomic
def move_category(org: Organization, user: User, category_id: int, direction: Direction) -> None:
    Category.objects.get(organization=org, pk=category_id)  # 404 for another press's id
    _move(Category.objects.filter(organization=org), category_id, direction)


@transaction.atomic
def move_item(org: Organization, user: User, item_id: int, direction: Direction) -> None:
    item = Item.objects.get(organization=org, pk=item_id)
    group = Item.objects.filter(organization=org, kind=item.kind, category=item.category_id)
    _move(group, item_id, direction)


@transaction.atomic
def delete_category(org: Organization, user: User, category_id: int) -> None:
    category = Category.objects.select_for_update().get(organization=org, pk=category_id)
    if category.items.exists():
        raise BusinessError("Delete or move the products in this category first.")
    category.delete()


@transaction.atomic
def delete_item(org: Organization, user: User, item_id: int) -> None:
    item = Item.objects.select_for_update().get(organization=org, pk=item_id)
    _delete_file_after_commit(item.image)
    item.delete()


@transaction.atomic
def set_item_photo(org: Organization, user: User, item_id: int, image: UploadedFile) -> Item:
    item = Item.objects.select_for_update().get(organization=org, pk=item_id)
    _delete_file_after_commit(item.image)
    item.image = image
    item.builtin_image = ""
    item.save(update_fields=["image", "builtin_image", "updated_at"])
    return item


@transaction.atomic
def remove_item_photo(org: Organization, user: User, item_id: int) -> Item:
    item = Item.objects.select_for_update().get(organization=org, pk=item_id)
    _delete_file_after_commit(item.image)
    item.image = ""
    item.builtin_image = ""
    item.save(update_fields=["image", "builtin_image", "updated_at"])
    return item


@transaction.atomic
def set_logo(org: Organization, user: User, image: UploadedFile | None) -> Website:
    """Upload a new logo, or remove it with `image=None`."""
    website = website_for(org)
    website = Website.objects.select_for_update().get(pk=website.pk)
    _delete_file_after_commit(website.logo)
    website.logo = image or ""
    website.save(update_fields=["logo", "updated_at"])
    return website
