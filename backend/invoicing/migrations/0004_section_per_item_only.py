import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    """Split from 0003: Postgres refuses ALTER TABLE in the transaction that updated the rows."""

    dependencies = [
        ("invoicing", "0003_invoiceitem_section"),
    ]

    operations = [
        migrations.AlterField(
            model_name="invoiceitem",
            name="section",
            field=models.ForeignKey(
                on_delete=django.db.models.deletion.PROTECT,
                related_name="items",
                to="invoicing.section",
            ),
        ),
        migrations.RemoveField(
            model_name="invoice",
            name="section",
        ),
    ]
