import pytest

from core.models import DefaultRole, User
from core.services import default_role
from core.tests.factories import UserFactory

pytestmark = pytest.mark.django_db

URL = "/api/v1/users/"


def test_owner_lists_only_own_org_users(api, owner, other_org):
    UserFactory(organization=other_org)
    resp = api(owner).get(URL)
    assert resp.status_code == 200
    assert [u["id"] for u in resp.data["results"]] == [owner.id]


def test_owner_creates_user_in_own_org_ignoring_client_org(api, owner, other_org):
    resp = api(owner).post(
        URL,
        {
            "username": "counter1",
            "password": "s3cure-pass-99",
            "role": default_role(owner.organization, DefaultRole.STAFF).pk,
            "organization": other_org.id,
        },
        format="json",
    )
    assert resp.status_code == 201, resp.data
    created = User.objects.get(username="counter1")
    assert created.organization == owner.organization
    assert created.check_password("s3cure-pass-99")
    assert "password" not in resp.data


def test_create_user_rejects_weak_password(api, owner):
    staff_role = default_role(owner.organization, DefaultRole.STAFF).pk
    resp = api(owner).post(
        URL, {"username": "x1", "password": "123", "role": staff_role}, format="json"
    )
    assert resp.status_code == 400
    assert "password" in resp.data


@pytest.mark.parametrize(
    "role",
    [DefaultRole.MANAGER, DefaultRole.ACCOUNTANT, DefaultRole.STAFF, DefaultRole.STOREKEEPER],
)
def test_non_owner_cannot_manage_users(api, make_user, role):
    assert api(make_user(role)).get(URL).status_code == 403


def test_other_org_user_is_not_found(api, owner, other_org):
    stranger = UserFactory(organization=other_org)
    client = api(owner)
    assert client.get(f"{URL}{stranger.id}/").status_code == 404
    resp = client.patch(f"{URL}{stranger.id}/", {"is_active": False}, format="json")
    assert resp.status_code == 404
    stranger.refresh_from_db()
    assert stranger.is_active


def test_owner_can_change_role_and_deactivate(api, owner, make_user):
    staff = make_user(DefaultRole.STAFF)
    accountant = default_role(owner.organization, DefaultRole.ACCOUNTANT)
    resp = api(owner).patch(
        f"{URL}{staff.id}/", {"role": accountant.pk, "is_active": False}, format="json"
    )
    assert resp.status_code == 200
    staff.refresh_from_db()
    assert (staff.role, staff.is_active) == (accountant, False)


@pytest.mark.parametrize("field", ["role", "is_active"])
def test_owner_cannot_demote_or_deactivate_self(api, owner, field):
    staff = default_role(owner.organization, DefaultRole.STAFF)
    change = {"role": staff.pk} if field == "role" else {"is_active": False}
    resp = api(owner).patch(f"{URL}{owner.id}/", change, format="json")
    assert resp.status_code == 400


def test_users_cannot_be_deleted(api, owner, make_user):
    staff = make_user(DefaultRole.STAFF)
    assert api(owner).delete(f"{URL}{staff.id}/").status_code == 405
