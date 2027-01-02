from django.db import migrations

from website import defaults


def seed_presses(apps, schema_editor):
    """Every press starts with the content the public site showed before it could be edited."""
    Organization = apps.get_model("core", "Organization")
    models = {name: apps.get_model("website", name) for name in ("Website", "Category", "Item")}
    for org in Organization.objects.all():
        defaults.seed(org, **models)


class Migration(migrations.Migration):
    dependencies = [("website", "0001_website"), ("core", "0008_organization_backup_email_frequency")]

    operations = [migrations.RunPython(seed_presses, migrations.RunPython.noop)]
