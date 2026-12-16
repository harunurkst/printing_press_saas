"""Roles -> permissions. The ONLY place that knows which role may do what."""

from rest_framework.permissions import BasePermission

from core.models import Role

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
    }
)

ROLE_PERMISSIONS: dict[str, frozenset[str]] = {
    Role.OWNER: ALL_PERMISSIONS,
    Role.MANAGER: ALL_PERMISSIONS - {"users.manage", "invoice.reminders", "invoice.history"},
    Role.ACCOUNTANT: frozenset(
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
    Role.STOREKEEPER: frozenset({"stock.view", "stock.edit"}),
    Role.STAFF: frozenset(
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
    return ROLE_PERMISSIONS.get(user.role, frozenset())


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
