"""Custom roles: the owner creates, edits and deletes roles (docs/PLAN.md §3)."""

import pytest

from core.models import DefaultRole, Role
from core.permissions import ALL_PERMISSIONS, permissions_for
from core.services import default_role

pytestmark = pytest.mark.django_db

URL = "/api/v1/roles/"
USERS = "/api/v1/users/"


def create(client, name="Designer", permissions=("invoice.view",)):
    return client.post(URL, {"name": name, "permissions": list(permissions)}, format="json")


@pytest.fixture
def hr(api, owner, make_user):
    """A non-owner who may manage users and view memos, nothing else."""
    body = create(api(owner), "HR", ["users.manage", "invoice.view"]).data
    return make_user(Role.objects.get(pk=body["id"]))


def test_a_new_press_has_the_default_roles(api, owner, org):
    for key in DefaultRole.values:
        default_role(org, key)

    rows = api(owner).get(URL).data["results"]

    assert {r["key"] for r in rows} == set(DefaultRole.values)
    mine = next(r for r in rows if r["key"] == "owner")
    assert mine["is_owner"] is True
    assert mine["user_count"] == 1
    assert set(mine["permissions"]) == ALL_PERMISSIONS


def test_owner_creates_a_role_and_needed_permissions_are_added(api, owner, make_user):
    resp = create(api(owner), permissions=["invoice.pay"])

    assert resp.status_code == 201, resp.data
    assert resp.data["permissions"] == ["invoice.pay", "invoice.view"]
    user = make_user(Role.objects.get(pk=resp.data["id"]))
    assert permissions_for(user) == {"invoice.pay", "invoice.view"}


def test_editing_a_role_changes_what_its_users_may_do(api, owner, make_user):
    staff = make_user(DefaultRole.STAFF)

    resp = api(owner).patch(
        f"{URL}{staff.role_id}/", {"permissions": ["stock.view"]}, format="json"
    )

    assert resp.status_code == 200, resp.data
    assert api(staff).get("/api/v1/invoices/").status_code == 403


def test_renaming_a_default_role_drops_its_translation_key(api, owner):
    staff = default_role(owner.organization, DefaultRole.STAFF)

    resp = api(owner).patch(f"{URL}{staff.pk}/", {"name": "Counter"}, format="json")

    assert (resp.data["name"], resp.data["key"]) == ("Counter", "")


@pytest.mark.parametrize(
    "body",
    [
        {"name": "  ", "permissions": []},
        {"name": "manager", "permissions": []},
        {"name": "X", "permissions": ["invoice.destroy"]},
    ],
)
def test_role_validation(api, owner, body):
    default_role(owner.organization, DefaultRole.MANAGER)

    assert api(owner).post(URL, body, format="json").status_code == 400


def test_the_owner_role_cannot_be_changed_or_deleted(api, owner):
    client = api(owner)
    url = f"{URL}{owner.role_id}/"

    assert client.patch(url, {"name": "Boss"}, format="json").status_code == 400
    assert client.delete(url).status_code == 400


def test_delete_only_an_unused_role(api, owner, make_user):
    client = api(owner)
    staff = make_user(DefaultRole.STAFF)

    assert client.delete(f"{URL}{staff.role_id}/").status_code == 400
    spare = create(client).data["id"]
    assert client.delete(f"{URL}{spare}/").status_code == 204
    assert not Role.objects.filter(pk=spare).exists()


@pytest.mark.parametrize("key", [DefaultRole.MANAGER, DefaultRole.STAFF])
def test_roles_need_users_manage(api, make_user, key):
    client = api(make_user(key))

    assert client.get(URL).status_code == 403
    assert create(client).status_code == 403


def test_another_press_role_is_not_found_and_not_assignable(api, owner, other_org):
    stranger = default_role(other_org, DefaultRole.STAFF)
    client = api(owner)

    assert client.get(f"{URL}{stranger.pk}/").status_code == 404
    assert client.patch(f"{URL}{stranger.pk}/", {"name": "x"}, format="json").status_code == 404
    assert client.delete(f"{URL}{stranger.pk}/").status_code == 404
    resp = client.post(
        USERS,
        {"username": "x1", "password": "s3cure-pass-99", "role": stranger.pk},
        format="json",
    )
    assert resp.status_code == 400
    assert "role" in resp.data


# --- a non-owner with users.manage cannot give themselves more ----------------------------------


def test_cannot_grant_a_permission_you_do_not_have(api, hr):
    resp = create(api(hr), "Sneaky", ["invoice.cancel"])

    assert resp.status_code == 400
    assert "permissions" in resp.data


def test_cannot_edit_own_role(api, hr):
    resp = api(hr).patch(f"{URL}{hr.role_id}/", {"name": "HR2"}, format="json")

    assert resp.status_code == 400


def test_cannot_edit_or_delete_a_bigger_role(api, owner, hr):
    manager = default_role(owner.organization, DefaultRole.MANAGER)
    client = api(hr)

    assert client.patch(f"{URL}{manager.pk}/", {"name": "x"}, format="json").status_code == 400
    assert client.delete(f"{URL}{manager.pk}/").status_code == 400


def test_cannot_make_an_owner_or_take_over_the_owner(api, owner, hr):
    client = api(hr)

    resp = client.post(
        USERS,
        {"username": "x2", "password": "s3cure-pass-99", "role": owner.role_id},
        format="json",
    )
    assert resp.status_code == 400
    resp = client.patch(f"{USERS}{owner.pk}/", {"password": "s3cure-pass-99"}, format="json")
    assert resp.status_code == 400
