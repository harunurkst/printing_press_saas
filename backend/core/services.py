"""Roles and who may hand them out. Every write to a role goes through these functions."""

from django.db import transaction

from core.exceptions import BusinessError
from core.models import DefaultRole, Organization, Role, User
from core.permissions import (
    ALL_PERMISSIONS,
    DEFAULT_ROLE_PERMISSIONS,
    permissions_for,
    with_required,
)


def default_role(org: Organization, key: str) -> Role:
    """The press's default role `key`, created if it is not there (new press)."""
    role, _ = Role.objects.get_or_create(
        organization=org,
        key=key,
        defaults={
            "name": DefaultRole(key).label,
            "permissions": sorted(DEFAULT_ROLE_PERMISSIONS[key]),
        },
    )
    return role


def create_default_roles(org: Organization) -> None:
    for key in DefaultRole.values:
        default_role(org, key)


def check_within_own(actor: User, role: Role, field: str | None = None) -> None:
    """Nobody hands out, or takes over, more than they have themselves."""
    if role.is_owner:
        allowed = actor.role is not None and actor.role.is_owner
    else:
        allowed = permissions_for(actor).issuperset(ALL_PERMISSIONS.intersection(role.permissions))
    if not allowed:
        raise BusinessError("This role can do more than yours, so you cannot use it.", field)


def _clean_name(org: Organization, name: str, role_id: int | None = None) -> str:
    name = name.strip()
    if not name:
        raise BusinessError("Enter a name for the role.", field="name")
    others = Role.objects.filter(organization=org, name__iexact=name)
    if role_id is not None:
        others = others.exclude(pk=role_id)
    if others.exists():
        raise BusinessError("A role with this name already exists.", field="name")
    return name


def _clean_permissions(actor: User, permissions: list[str]) -> list[str]:
    wanted = with_required(permissions)
    if not ALL_PERMISSIONS.issuperset(wanted):
        raise BusinessError("Unknown permission.", field="permissions")
    if not permissions_for(actor).issuperset(wanted):
        raise BusinessError("You can only give permissions you have.", field="permissions")
    return wanted


def _locked_role(org: Organization, actor: User, role_id: int) -> Role:
    role = Role.objects.select_for_update().get(organization=org, pk=role_id)
    if role.is_owner:
        raise BusinessError("The owner role cannot be changed or deleted.")
    if role.pk == actor.role_id:
        raise BusinessError("You cannot change your own role.")
    check_within_own(actor, role)
    return role


@transaction.atomic
def create_role(org: Organization, user: User, *, name: str, permissions: list[str]) -> Role:
    return Role.objects.create(
        organization=org,
        name=_clean_name(org, name),
        permissions=_clean_permissions(user, permissions),
    )


@transaction.atomic
def update_role(
    org: Organization,
    user: User,
    role_id: int,
    *,
    name: str | None = None,
    permissions: list[str] | None = None,
) -> Role:
    role = _locked_role(org, user, role_id)
    if name is not None:
        name = _clean_name(org, name, role.pk)
        if name != role.name:
            role.name, role.key = name, ""
    if permissions is not None:
        role.permissions = _clean_permissions(user, permissions)
    role.save()
    return role


@transaction.atomic
def delete_role(org: Organization, user: User, role_id: int) -> None:
    role = _locked_role(org, user, role_id)
    if role.users.exists():
        raise BusinessError("Give its users another role before deleting this one.")
    role.delete()
