import pytest

from core.models import DefaultRole
from core.permissions import ALL_PERMISSIONS, DEFAULT_ROLE_PERMISSIONS, has_perm


def test_every_default_role_is_defined():
    assert set(DEFAULT_ROLE_PERMISSIONS) == set(DefaultRole.values)


def test_role_permissions_only_use_known_permissions():
    for perms in DEFAULT_ROLE_PERMISSIONS.values():
        assert perms <= ALL_PERMISSIONS


def test_owner_has_every_permission():
    assert DEFAULT_ROLE_PERMISSIONS[DefaultRole.OWNER] == ALL_PERMISSIONS


@pytest.mark.django_db
@pytest.mark.parametrize(
    "role,perm,expected",
    [
        (DefaultRole.OWNER, "users.manage", True),
        (DefaultRole.MANAGER, "users.manage", False),
        (DefaultRole.MANAGER, "invoice.cancel", True),
        (DefaultRole.ACCOUNTANT, "invoice.pay", True),
        (DefaultRole.ACCOUNTANT, "invoice.cancel", False),
        (DefaultRole.STAFF, "invoice.create", True),
        (DefaultRole.STAFF, "invoice.pay", False),
        (DefaultRole.STOREKEEPER, "invoice.view", False),
        (DefaultRole.STOREKEEPER, "stock.edit", True),
        (DefaultRole.MANAGER, "stock.edit", True),
        (DefaultRole.ACCOUNTANT, "stock.view", True),
        (DefaultRole.ACCOUNTANT, "stock.edit", False),
        (DefaultRole.STAFF, "stock.view", True),
        (DefaultRole.STAFF, "stock.edit", False),
        (DefaultRole.OWNER, "data.export", True),
        (DefaultRole.MANAGER, "data.export", False),
        (DefaultRole.ACCOUNTANT, "data.export", False),
        (DefaultRole.OWNER, "activity.view", True),
        (DefaultRole.MANAGER, "activity.view", False),
        (DefaultRole.ACCOUNTANT, "activity.view", False),
    ],
)
def test_has_perm_matrix(make_user, role, perm, expected):
    assert has_perm(make_user(role), perm) is expected


@pytest.mark.django_db
def test_inactive_user_has_no_permissions(make_user):
    assert has_perm(make_user(DefaultRole.OWNER, is_active=False), "invoice.view") is False


@pytest.mark.django_db
def test_user_of_inactive_org_has_no_permissions(make_user, org):
    user = make_user(DefaultRole.OWNER)
    org.is_active = False
    org.save()
    assert has_perm(user, "invoice.view") is False
