import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from core.models import DefaultRole
from website import serializers as website_serializers
from website.models import Category, Item, ItemKind
from website.services import website_for

pytestmark = pytest.mark.django_db

URL = "/api/v1/website/"
LOGO = "/api/v1/website/logo/"
CATEGORIES = "/api/v1/website/categories/"
ITEMS = "/api/v1/website/items/"


# --- The website's settings and texts -------------------------------------------------------


def test_first_visit_starts_from_the_current_website(api, owner):
    resp = api(owner).get(URL)
    assert resp.status_code == 200, resp.data
    assert resp.data["is_public"] is True  # the only press on this server
    # The name and every text start filled in with what the site said, so each editor box
    # opens with the real wording.
    assert resp.data["site_name"] == "Al Karim Printers"
    assert len(resp.data["texts"]["en"]) == len(resp.data["texts"]["bn"]) == 20
    assert resp.data["texts"]["en"]["landing.hero.title"] == (
        "Everything you need printed, under one roof."
    )
    assert len(resp.data["categories"]) == 5
    assert resp.data["categories"][0]["products"][0]["is_active"] is True
    assert api(owner).get(URL).data["categories"] == resp.data["categories"]  # seeded once


def test_owner_edits_name_contacts_and_texts(api, owner):
    payload = {
        "site_name": "  Al Karim Printers ",
        "phones": ["01711-000000", " ", "02 9661234"],
        "whatsapp": "+8801712345678",
        "designer_count": 9,
        "texts": {
            "en": {"landing.hero.title": " We print it all ", "landing.hero.subtitle": "  "},
            "bn": {"footer.tagline": "সব প্রিন্ট এক জায়গায়"},
        },
    }
    resp = api(owner).patch(URL, payload, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["site_name"] == "Al Karim Printers"
    assert resp.data["phones"] == ["01711-000000", "02 9661234"]
    assert resp.data["whatsapp"] == "01712345678"
    assert resp.data["designer_count"] == 9
    # Blank texts are dropped, so the built-in wording shows again.
    assert resp.data["texts"] == {
        "en": {"landing.hero.title": "We print it all"},
        "bn": {"footer.tagline": "সব প্রিন্ট এক জায়গায়"},
    }
    assert api().get("/api/v1/site/").data["site_name"] == "Al Karim Printers"


@pytest.mark.parametrize(
    "payload, field",
    [
        ({"texts": {"fr": {}}}, "texts"),
        ({"texts": {"en": {"landing.meta.description": "x"}}}, "texts"),
        ({"texts": {"en": {"landing.hero.title": "x" * 501}}}, "texts"),
        ({"texts": {"en": {"landing.hero.title": 5}}}, "texts"),
        ({"phones": "01711000000"}, "phones"),
        ({"phones": ["call me"]}, "phones"),
        ({"phones": ["01711000000"] * 7}, "phones"),
        ({"whatsapp": "12345"}, "whatsapp"),
        ({"designer_count": 1000}, "designer_count"),
        ({"site_name": "x" * 101}, "site_name"),
    ],
)
def test_invalid_settings_are_rejected(api, owner, payload, field):
    resp = api(owner).patch(URL, payload, format="json")
    assert resp.status_code == 400
    assert field in resp.data


@pytest.mark.parametrize(
    "role", [DefaultRole.ACCOUNTANT, DefaultRole.STAFF, DefaultRole.STOREKEEPER]
)
def test_roles_without_settings_permission_get_403(api, make_user, role, website, product):
    client = api(make_user(role))
    assert client.get(URL).status_code == 403
    assert client.patch(URL, {"site_name": "x"}, format="json").status_code == 403
    assert client.put(LOGO, {}).status_code == 403
    assert client.post(CATEGORIES, {"name_en": "x"}, format="json").status_code == 403
    assert client.patch(f"{ITEMS}{product.pk}/", {"name_en": "x"}, format="json").status_code == 403
    assert client.delete(f"{ITEMS}{product.pk}/").status_code == 403


def test_manager_can_edit(api, make_user):
    resp = api(make_user(DefaultRole.MANAGER)).patch(URL, {"site_name": "M"}, format="json")
    assert resp.status_code == 200


def test_anonymous_gets_401(api):
    assert api().get(URL).status_code == 401
    assert api().post(CATEGORIES, {"name_en": "x"}, format="json").status_code == 401


def test_editing_is_own_press_only(api, owner, other_org):
    other = website_for(other_org)
    assert api(owner).patch(URL, {"site_name": "Mine"}, format="json").status_code == 200
    other.refresh_from_db()
    assert other.site_name == "Al Karim Printers"  # still its starting name


def test_is_public_is_false_when_another_press_is_shown(api, owner, settings, other_org):
    settings.SITE_ORGANIZATION_ID = other_org.pk
    assert api(owner).get(URL).data["is_public"] is False


# --- Photos -----------------------------------------------------------------------------------


def test_uploaded_photo_replaces_the_built_in_one_and_the_old_file(
    api, owner, product, photo, media_root, django_capture_on_commit_callbacks
):
    client = api(owner)
    url = f"{ITEMS}{product.pk}/photo/"
    resp = client.post(url, {"image": photo()}, format="multipart")
    assert resp.status_code == 200, resp.data
    assert resp.data["builtin_image"] == ""
    assert resp.data["image_url"].startswith(f"/media/website/{owner.organization_id}/")
    first = media_root / resp.data["image_url"].removeprefix("/media/")
    assert first.exists()

    with django_capture_on_commit_callbacks(execute=True):
        resp = client.post(url, {"image": photo("JPEG", "new.jpg")}, format="multipart")
    assert resp.status_code == 200, resp.data
    assert resp.data["image_url"].endswith(".jpg")
    assert not first.exists()


def test_removing_a_photo_deletes_the_file(
    api, owner, product, photo, media_root, django_capture_on_commit_callbacks
):
    client = api(owner)
    url = f"{ITEMS}{product.pk}/photo/"
    image_url = client.post(url, {"image": photo()}, format="multipart").data["image_url"]
    with django_capture_on_commit_callbacks(execute=True):
        resp = client.delete(url)
    assert resp.status_code == 200
    assert (resp.data["image_url"], resp.data["builtin_image"]) == (None, "")
    assert not (media_root / image_url.removeprefix("/media/")).exists()


def test_deleting_an_item_deletes_its_photo(
    api, owner, product, photo, media_root, django_capture_on_commit_callbacks
):
    client = api(owner)
    url = f"{ITEMS}{product.pk}/photo/"
    image_url = client.post(url, {"image": photo()}, format="multipart").data["image_url"]
    with django_capture_on_commit_callbacks(execute=True):
        assert client.delete(f"{ITEMS}{product.pk}/").status_code == 204
    assert not Item.objects.filter(pk=product.pk).exists()
    assert not (media_root / image_url.removeprefix("/media/")).exists()


def test_photo_must_be_a_small_jpg_png_or_webp(api, owner, product, photo, monkeypatch):
    client = api(owner)
    url = f"{ITEMS}{product.pk}/photo/"
    assert client.post(url, {}, format="multipart").status_code == 400
    fake = SimpleUploadedFile("x.png", b"not a picture", content_type="image/png")
    assert "image" in client.post(url, {"image": fake}, format="multipart").data
    gif = client.post(url, {"image": photo("GIF", "a.gif")}, format="multipart")
    assert gif.status_code == 400
    assert gif.data["image"] == ["Choose a JPG, PNG or WebP photo."]
    monkeypatch.setattr(website_serializers, "MAX_PHOTO_BYTES", 10)
    big = client.post(url, {"image": photo()}, format="multipart")
    assert big.data["image"] == ["The photo is too big. Choose one under 5 MB."]


def test_logo_upload_and_remove(api, owner, photo, django_capture_on_commit_callbacks):
    client = api(owner)
    resp = client.put(LOGO, {"image": photo()}, format="multipart")
    assert resp.status_code == 200, resp.data
    assert resp.data["logo_url"].startswith("/media/website/")
    assert api().get("/api/v1/site/").data["logo_url"] == resp.data["logo_url"]
    with django_capture_on_commit_callbacks(execute=True):
        assert client.delete(LOGO).data["logo_url"] is None
    assert client.put(LOGO, {}, format="multipart").status_code == 400


# --- Categories and items ---------------------------------------------------------------------


def test_add_category_and_product_at_the_end(api, owner, website):
    client = api(owner)
    resp = client.post(CATEGORIES, {"name_en": " Boxes ", "name_bn": "বাক্স"}, format="json")
    assert resp.status_code == 201, resp.data
    assert (resp.data["name_en"], resp.data["position"]) == ("Boxes", 5)
    category = resp.data["id"]

    resp = client.post(
        ITEMS,
        {"kind": "product", "category": category, "name_en": "Pizza box", "fit": "contain"},
        format="json",
    )
    assert resp.status_code == 201, resp.data
    assert (resp.data["position"], resp.data["fit"], resp.data["image_url"]) == (0, "contain", None)
    shown = api().get("/api/v1/site/").data["categories"][-1]
    assert (shown["name_en"], shown["products"][0]["name_en"]) == ("Boxes", "Pizza box")


def test_add_service_and_machine(api, owner, website):
    client = api(owner)
    resp = client.post(ITEMS, {"kind": "finishing", "name_en": "Embossing"}, format="json")
    assert resp.status_code == 201, resp.data
    assert resp.data["position"] == 5
    assert (
        client.post(ITEMS, {"kind": "machine", "name_en": "Laser"}, format="json").status_code
        == 201
    )


@pytest.mark.parametrize(
    "payload, field",
    [
        ({"kind": "product", "name_en": "No category"}, "category"),
        ({"kind": "printing", "name_en": "x", "category": "CATEGORY"}, "category"),
        ({"kind": "sofa", "name_en": "x"}, "kind"),
        ({"kind": "printing", "name_en": "  "}, "name_en"),
        ({"kind": "printing", "name_en": "x", "fit": "stretch"}, "fit"),
    ],
)
def test_invalid_items_are_rejected(api, owner, org, website, payload, field):
    if payload.get("category") == "CATEGORY":
        payload["category"] = Category.objects.filter(organization=org).first().pk
    resp = api(owner).post(ITEMS, payload, format="json")
    assert resp.status_code == 400
    assert field in resp.data


def test_category_name_is_required(api, owner):
    resp = api(owner).post(CATEGORIES, {"name_en": " "}, format="json")
    assert resp.status_code == 400
    assert "name_en" in resp.data


def test_rename_hide_and_refit_an_item_but_not_move_it_to_another_kind(api, owner, product):
    resp = api(owner).patch(
        f"{ITEMS}{product.pk}/",
        {
            "name_en": "Big banner",
            "name_bn": "বড় ব্যানার",
            "is_active": False,
            "fit": "cover",
            "white_background": True,
            "kind": "machine",
            "category": None,
        },
        format="json",
    )
    assert resp.status_code == 200, resp.data
    product.refresh_from_db()
    assert (product.name_en, product.name_bn, product.is_active) == (
        "Big banner",
        "বড় ব্যানার",
        False,
    )
    assert (product.fit, product.white_background) == ("cover", True)
    assert (product.kind, product.category_id is not None) == (ItemKind.PRODUCT, True)


def test_move_items_up_and_down(api, owner, org, website):
    client = api(owner)

    def names():
        rows = Item.objects.filter(organization=org, kind=ItemKind.PRINTING).order_by("position")
        return [row.name_en for row in rows]

    first, second = Item.objects.filter(organization=org, kind=ItemKind.PRINTING)[:2]
    resp = client.post(f"{ITEMS}{second.pk}/move/", {"direction": "up"}, format="json")
    assert resp.status_code == 204
    assert names()[:2] == [second.name_en, first.name_en]
    client.post(f"{ITEMS}{second.pk}/move/", {"direction": "up"}, format="json")  # already first
    assert names()[0] == second.name_en
    bad = client.post(f"{ITEMS}{second.pk}/move/", {"direction": "left"}, format="json")
    assert bad.status_code == 400


def test_move_category(api, owner, org, website):
    first, second = Category.objects.filter(organization=org)[:2]
    resp = api(owner).post(f"{CATEGORIES}{first.pk}/move/", {"direction": "down"}, format="json")
    assert resp.status_code == 204
    assert list(Category.objects.filter(organization=org)[:2]) == [second, first]


def test_category_with_products_cannot_be_deleted(api, owner, org, website):
    client = api(owner)
    category = Category.objects.filter(organization=org).first()
    resp = client.delete(f"{CATEGORIES}{category.pk}/")
    assert resp.status_code == 400
    assert resp.data == {"detail": "Delete or move the products in this category first."}
    Item.objects.filter(category=category).delete()
    assert client.delete(f"{CATEGORIES}{category.pk}/").status_code == 204


def test_other_press_rows_are_404(api, owner, other_org, photo):
    website_for(other_org)
    item = Item.objects.filter(organization=other_org, kind=ItemKind.PRODUCT).first()
    category = item.category
    client = api(owner)
    assert client.patch(f"{ITEMS}{item.pk}/", {"name_en": "x"}, format="json").status_code == 404
    assert client.delete(f"{ITEMS}{item.pk}/").status_code == 404
    move = client.post(f"{ITEMS}{item.pk}/move/", {"direction": "up"}, format="json")
    assert move.status_code == 404
    upload = client.post(f"{ITEMS}{item.pk}/photo/", {"image": photo()}, format="multipart")
    assert upload.status_code == 404
    assert client.delete(f"{CATEGORIES}{category.pk}/").status_code == 404
    new = {"kind": "product", "category": category.pk, "name_en": "x"}
    assert client.post(ITEMS, new, format="json").status_code == 404
    item.refresh_from_db()
    assert item.name_en != "x"
