"""Roles and who may hand them out, and where a press's daily export is emailed.

Every write to a role or to the backup address goes through these functions.
"""

from django.core.mail import send_mail
from django.db import transaction
from django.utils.crypto import constant_time_compare, salted_hmac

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


def _backup_email_code(org: Organization, email: str) -> str:
    """Six digits tied to this press and this address, so there is nothing to store or expire."""
    digest = salted_hmac("core.backup-email", f"{org.pk}:{email}").hexdigest()
    return f"{int(digest, 16) % 1_000_000:06d}"


@transaction.atomic
def set_backup_email(org: Organization, user: User, *, email: str) -> Organization:
    """Set (or with "" switch off) the address of the daily export.

    A new address is mailed a code and gets no export until `confirm_backup_email`: one
    mistyped letter would otherwise send the press's customers and accounts to a stranger.
    """
    org = Organization.objects.select_for_update().get(pk=org.pk)
    email = email.strip()
    if email == org.backup_email and org.backup_email_confirmed:
        return org
    # A new address is a wish to receive the email, so the switch goes back on.
    org.backup_email, org.backup_email_confirmed, org.backup_email_enabled = email, False, True
    org.save(update_fields=["backup_email", "backup_email_confirmed", "backup_email_enabled"])
    if email:
        try:
            send_mail(
                f"{org.name}: confirm your backup email",
                f"Your code is {_backup_email_code(org, email)}\n\n"
                "Type it in Settings > Backup email to start receiving a copy of your "
                "press's data by email.\n"
                "সেটিংস > দৈনিক ব্যাকআপ ইমেইল-এ এই কোডটি লিখুন।\n\n"
                "If you did not ask for this, ignore this email.",
                None,
                [email],
            )
        except OSError:  # includes smtplib's errors; raising undoes the save above
            raise BusinessError(
                "The email could not be sent. Check the address and try again.", field="email"
            ) from None
    return org


@transaction.atomic
def confirm_backup_email(org: Organization, user: User, *, code: str) -> Organization:
    org = Organization.objects.select_for_update().get(pk=org.pk)
    if not org.backup_email:
        raise BusinessError("Enter the backup email address first.", field="code")
    if not constant_time_compare(code.strip(), _backup_email_code(org, org.backup_email)):
        raise BusinessError(
            "This code is not right. Check the email and type it again.", field="code"
        )
    org.backup_email_confirmed = True
    org.save(update_fields=["backup_email_confirmed"])
    return org


@transaction.atomic
def set_backup_email_enabled(org: Organization, user: User, *, enabled: bool) -> Organization:
    """Pause or resume the daily export; the confirmed address stays as it is."""
    org = Organization.objects.select_for_update().get(pk=org.pk)
    if not org.backup_email_confirmed:
        raise BusinessError("Confirm the backup email address first.", field="enabled")
    org.backup_email_enabled = enabled
    org.save(update_fields=["backup_email_enabled"])
    return org


@transaction.atomic
def set_backup_email_frequency(org: Organization, user: User, *, frequency: str) -> Organization:
    """Daily: each email holds that day's data. Weekly: one email a week with the week's."""
    org = Organization.objects.select_for_update().get(pk=org.pk)
    org.backup_email_frequency = frequency
    org.save(update_fields=["backup_email_frequency"])
    return org
