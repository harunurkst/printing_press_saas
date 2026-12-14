import pytest

from core.models import Role
from core.permissions import ALL_PERMISSIONS, ROLE_PERMISSIONS, has_perm


def test_every_role_is_defined():
    assert set(ROLE_PERMISSIONS) == set(Role.values)


def test_role_permissions_only_use_known_permissions():
    for perms in ROLE_PERMISSIONS.values():
        assert perms <= ALL_PERMISSIONS


def test_owner_has_every_permission():
    assert ROLE_PERMISSIONS[Role.OWNER] == ALL_PERMISSIONS


@pytest.mark.django_db
@pytest.mark.parametrize(
    "role,perm,expected",
    [
        (Role.OWNER, "users.manage", True),
        (Role.MANAGER, "users.manage", False),
        (Role.MANAGER, "invoice.cancel", True),
        (Role.ACCOUNTANT, "invoice.pay", True),
        (Role.ACCOUNTANT, "invoice.cancel", False),
        (Role.STAFF, "invoice.create", True),
        (Role.STAFF, "invoice.pay", False),
        (Role.STOREKEEPER, "invoice.view", False),
        (Role.STOREKEEPER, "stock.edit", True),
        (Role.MANAGER, "stock.edit", True),
        (Role.ACCOUNTANT, "stock.view", True),
        (Role.ACCOUNTANT, "stock.edit", False),
        (Role.STAFF, "stock.view", True),
        (Role.STAFF, "stock.edit", False),
    ],
)
def test_has_perm_matrix(make_user, role, perm, expected):
    assert has_perm(make_user(role), perm) is expected


@pytest.mark.django_db
def test_inactive_user_has_no_permissions(make_user):
    assert has_perm(make_user(Role.OWNER, is_active=False), "invoice.view") is False


@pytest.mark.django_db
def test_user_of_inactive_org_has_no_permissions(make_user, org):
    user = make_user(Role.OWNER)
    org.is_active = False
    org.save()
    assert has_perm(user, "invoice.view") is False
