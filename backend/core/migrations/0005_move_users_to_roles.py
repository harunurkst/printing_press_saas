from django.db import migrations

# A copy of the defaults as they were when roles became editable: a migration must keep
# doing the same thing even after core/permissions.py changes.
ALL = [
    "customer.edit",
    "customer.view",
    "finance.create",
    "finance.view",
    "finance.void",
    "invoice.cancel",
    "invoice.create",
    "invoice.edit",
    "invoice.history",
    "invoice.pay",
    "invoice.reminders",
    "invoice.status",
    "invoice.view",
    "reports.view",
    "settings.manage",
    "stock.edit",
    "stock.view",
    "users.manage",
]
OWNER_ONLY = {"users.manage", "invoice.reminders", "invoice.history"}
ACCOUNTANT = [
    "customer.edit",
    "customer.view",
    "finance.create",
    "finance.view",
    "invoice.create",
    "invoice.edit",
    "invoice.pay",
    "invoice.status",
    "invoice.view",
    "reports.view",
    "stock.view",
]
STAFF = [
    "customer.edit",
    "customer.view",
    "invoice.create",
    "invoice.status",
    "invoice.view",
    "stock.view",
]
DEFAULTS = {
    "owner": ("Owner", ALL),
    "manager": ("Manager", [p for p in ALL if p not in OWNER_ONLY]),
    "accountant": ("Accountant", ACCOUNTANT),
    "storekeeper": ("Storekeeper", ["stock.edit", "stock.view"]),
    "staff": ("Staff", STAFF),
}


def forwards(apps, schema_editor):
    Organization = apps.get_model("core", "Organization")
    Role = apps.get_model("core", "Role")
    User = apps.get_model("core", "User")
    for org in Organization.objects.all():
        for key, (name, permissions) in DEFAULTS.items():
            role = Role.objects.create(organization=org, key=key, name=name, permissions=permissions)
            User.objects.filter(organization=org, role=key).update(new_role=role)


def backwards(apps, schema_editor):
    User = apps.get_model("core", "User")
    Role = apps.get_model("core", "Role")
    for user in User.objects.filter(new_role__isnull=False).select_related("new_role"):
        # A custom role has no old equivalent; staff is the smallest one with memo access.
        user.role = user.new_role.key or "staff"
        user.save(update_fields=["role"])
    User.objects.update(new_role=None)
    Role.objects.all().delete()


class Migration(migrations.Migration):
    dependencies = [("core", "0004_custom_roles")]

    operations = [migrations.RunPython(forwards, backwards)]
