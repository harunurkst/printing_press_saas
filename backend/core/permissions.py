"""Permissions, and what each default role starts with.

Each press keeps its roles in `core.models.Role`; the owner edits them in the app. The
permission strings, their dependencies and every check stay here.
"""

from rest_framework.permissions import BasePermission

from core.models import DefaultRole

ALL_PERMISSIONS: frozenset[str] = frozenset(
    {
        "users.manage",
        "settings.manage",
        "customer.view",
        "customer.edit",
        "invoice.view",
        "invoice.create",
        "invoice.edit",
        "invoice.pay",
        "invoice.cancel",
        "invoice.status",
        "invoice.reminders",
        "invoice.history",
        "finance.view",
        "finance.create",
        "finance.void",
        "stock.view",
        "stock.edit",
        "reports.view",
        "data.export",
        "activity.view",
    }
)

# A permission that is useless without another one brings it along.
REQUIRED_WITH: dict[str, tuple[str, ...]] = {
    "customer.edit": ("customer.view",),
    "invoice.create": ("invoice.view", "customer.view"),
    "invoice.edit": ("invoice.view", "customer.view"),
    "invoice.pay": ("invoice.view",),
    "invoice.cancel": ("invoice.view",),
    "invoice.status": ("invoice.view",),
    "invoice.reminders": ("invoice.view",),
    "invoice.history": ("invoice.view",),
    "finance.create": ("finance.view",),
    "finance.void": ("finance.view",),
    "stock.edit": ("stock.view",),
    "data.export": ("invoice.view",),
}


def with_required(permissions) -> list[str]:
    """`permissions` plus what they need to be usable, sorted."""
    wanted = set(permissions)
    for perm in permissions:
        wanted.update(REQUIRED_WITH.get(perm, ()))
    return sorted(wanted)


DEFAULT_ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    DefaultRole.OWNER: ALL_PERMISSIONS,
    DefaultRole.MANAGER: ALL_PERMISSIONS
    - {"users.manage", "invoice.reminders", "invoice.history", "data.export", "activity.view"},
    DefaultRole.ACCOUNTANT: frozenset(
        {
            "customer.view",
            "customer.edit",
            "invoice.view",
            "invoice.create",
            "invoice.edit",
            "invoice.pay",
            "invoice.status",
            "finance.view",
            "finance.create",
            "stock.view",
            "reports.view",
        }
    ),
    DefaultRole.STOREKEEPER: frozenset({"stock.view", "stock.edit"}),
    DefaultRole.STAFF: frozenset(
        {
            "customer.view",
            "customer.edit",
            "invoice.view",
            "invoice.create",
            "invoice.status",
            "stock.view",
        }
    ),
}


def is_tenant_user(user) -> bool:
    return bool(
        user
        and user.is_authenticated
        and user.is_active
        and user.organization_id
        and user.organization.is_active
    )


def permissions_for(user) -> frozenset[str]:
    if not is_tenant_user(user):
        return frozenset()
    role = user.role
    if role is None or role.organization_id != user.organization_id:
        return frozenset()
    if role.is_owner:
        return ALL_PERMISSIONS  # including ones added later
    return ALL_PERMISSIONS.intersection(role.permissions)


def has_perm(user, perm: str) -> bool:
    return perm in permissions_for(user)


class DenyAll(BasePermission):
    """Global default: a view that doesn't declare its permissions is closed."""

    def has_permission(self, request, view) -> bool:
        return False


class ActionPermission(BasePermission):
    """Checks `view.required_permissions[view.action]`. Unlisted actions are denied."""

    def has_permission(self, request, view) -> bool:
        action = getattr(view, "action", None)
        if action is None:
            # HTTP method the viewset doesn't route: let DRF answer 405 to tenant users.
            return is_tenant_user(request.user)
        perm = getattr(view, "required_permissions", {}).get(action)
        return perm is not None and has_perm(request.user, perm)


class IsTenantUser(BasePermission):
    def has_permission(self, request, view) -> bool:
        return is_tenant_user(request.user)
