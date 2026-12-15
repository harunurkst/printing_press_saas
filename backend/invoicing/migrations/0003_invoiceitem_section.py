import django.db.models.deletion
from django.db import migrations, models
from django.db.models import OuterRef, Subquery


def copy_memo_section_to_items(apps, schema_editor):
    """Existing memos had one section for all lines: give every line that section."""
    Invoice = apps.get_model("invoicing", "Invoice")
    InvoiceItem = apps.get_model("invoicing", "InvoiceItem")
    memo_section = Invoice.objects.filter(pk=OuterRef("invoice_id")).values("section_id")
    InvoiceItem.objects.update(section_id=Subquery(memo_section))


class Migration(migrations.Migration):
    dependencies = [
        ("invoicing", "0002_invoice_item_gsm"),
    ]

    operations = [
        migrations.AddField(
            model_name="invoiceitem",
            name="section",
            field=models.ForeignKey(
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="items",
                to="invoicing.section",
            ),
        ),
        migrations.RunPython(copy_memo_section_to_items, migrations.RunPython.noop),
    ]
