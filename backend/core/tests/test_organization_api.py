import pytest

from core.models import DefaultRole

pytestmark = pytest.mark.django_db

URL = "/api/v1/organization/"
ME = "/api/v1/auth/me/"


def test_owner_updates_press_details_shown_on_memos(api, owner):
    client = api(owner)
    resp = client.patch(
        URL,
        {
            "name": "  Al Karim Printing Press ",
            "address": "12 Nilkhet\nDhaka",
            "phone": "01711-000000",
        },
        format="json",
    )
    assert resp.status_code == 200, resp.data
    assert resp.data == {
        "id": owner.organization_id,
        "name": "Al Karim Printing Press",
        "address": "12 Nilkhet\nDhaka",
        "phone": "01711-000000",
        "tagline": "",
        "proprietor": "",
        "email": "",
        "facebook": "",
    }
    assert client.get(ME).data["organization"]["name"] == "Al Karim Printing Press"


def test_partial_update_keeps_other_fields(api, owner):
    owner.organization.address = "Old address"
    owner.organization.save()
    resp = api(owner).patch(URL, {"phone": "029999999"}, format="json")
    assert resp.status_code == 200, resp.data
    assert (resp.data["address"], resp.data["phone"]) == ("Old address", "029999999")


def test_several_phone_numbers_are_allowed(api, owner):
    phones = "01711-000000, 01811-000000, 02-9661234, 02-9661235"
    resp = api(owner).patch(URL, {"phone": phones}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["phone"] == phones


@pytest.mark.parametrize(
    "payload, field",
    [
        ({"name": "   "}, "name"),
        ({"name": "x" * 201}, "name"),
        ({"phone": "1" * 101}, "phone"),
        ({"email": "nope"}, "email"),
    ],
)
def test_invalid_details_are_rejected(api, owner, payload, field):
    resp = api(owner).patch(URL, payload, format="json")
    assert resp.status_code == 400
    assert field in resp.data


def test_only_own_press_changes_and_client_cannot_set_id_or_status(api, owner, other_org):
    resp = api(owner).patch(
        URL, {"id": other_org.id, "is_active": False, "name": "Renamed"}, format="json"
    )
    assert resp.status_code == 200, resp.data
    owner.organization.refresh_from_db()
    other_org.refresh_from_db()
    assert (owner.organization.name, owner.organization.is_active) == ("Renamed", True)
    assert other_org.name == "Other Press"


@pytest.mark.parametrize(
    "role", [DefaultRole.ACCOUNTANT, DefaultRole.STAFF, DefaultRole.STOREKEEPER]
)
def test_roles_without_settings_permission_get_403(api, make_user, role):
    resp = api(make_user(role)).patch(URL, {"name": "Hacked"}, format="json")
    assert resp.status_code == 403


def test_manager_can_update(api, make_user):
    assert (
        api(make_user(DefaultRole.MANAGER)).patch(URL, {"name": "M"}, format="json").status_code
        == 200
    )


def test_anonymous_gets_401(api):
    assert api().patch(URL, {"name": "x"}, format="json").status_code == 401


def test_other_methods_are_not_allowed(api, owner):
    assert api(owner).get(URL).status_code == 405  # details come with /auth/me/
    assert api(owner).delete(URL).status_code == 405


def test_memo_header_and_footer_details_can_be_set(api, owner):
    details = {
        "tagline": "A solution of the best quality for printing",
        "proprietor": "জি এম তাওহিদ আনোয়ার",
        "email": "press@example.com",
        "facebook": "fb.com/examplepress",
    }
    client = api(owner)
    resp = client.patch(URL, details, format="json")
    assert resp.status_code == 200, resp.data
    organization = client.get(ME).data["organization"]
    assert {key: organization[key] for key in details} == details
