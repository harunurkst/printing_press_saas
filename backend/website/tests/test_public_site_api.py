import pytest

from core.tests.factories import OrganizationFactory
from website.models import Category, Item, ItemKind
from website.services import website_for

pytestmark = pytest.mark.django_db

URL = "/api/v1/site/"


def test_visitors_see_the_starting_website_without_signing_in(api, website):
    resp = api().get(URL)
    assert resp.status_code == 200, resp.data
    assert resp.data["phones"] == ["01306811751", "01858719797", "01627770518"]
    assert resp.data["designer_count"] == 7
    assert [c["name_en"] for c in resp.data["categories"]][0] == "Banners & posters"
    first = resp.data["categories"][0]["products"][0]
    assert first == {
        "id": first["id"],
        "name_en": "Cloth banner",
        "name_bn": "কাপড়ের ব্যানার",
        "image_url": None,
        "builtin_image": "cloth-banner",
        "fit": "contain",
        "white_background": False,
    }
    assert len(resp.data["hero"]) == 3
    assert len(resp.data["printing"]) == 4
    assert len(resp.data["finishing"]) == 5
    assert len(resp.data["machines"]) == 4
    assert "is_public" not in resp.data


def test_hidden_rows_and_empty_categories_are_not_shown(api, org, website):
    hidden = Item.objects.filter(organization=org, kind=ItemKind.PRINTING).first()
    hidden.is_active = False
    hidden.save()
    Category.objects.filter(organization=org, name_en="Stickers & labels").update(is_active=False)
    Category.objects.create(organization=org, name_en="Empty", position=99)

    data = api().get(URL).data
    assert hidden.name_en not in [s["name_en"] for s in data["printing"]]
    names = [c["name_en"] for c in data["categories"]]
    assert "Stickers & labels" not in names
    assert "Empty" not in names


def test_no_website_yet_is_404(api, org):
    assert api().get(URL).status_code == 404


def test_several_presses_need_the_setting(api, website, other_org):
    website_for(other_org)
    assert api().get(URL).status_code == 404


def test_the_setting_chooses_the_press(api, settings, website, other_org):
    website_for(other_org)
    Item.objects.filter(organization=other_org, kind=ItemKind.HERO).update(name_en="Other")
    settings.SITE_ORGANIZATION_ID = other_org.pk
    assert {h["name_en"] for h in api().get(URL).data["hero"]} == {"Other"}


def test_an_inactive_press_is_never_shown(api, settings):
    press = OrganizationFactory(is_active=False)
    website_for(press)
    settings.SITE_ORGANIZATION_ID = press.pk
    assert api().get(URL).status_code == 404
