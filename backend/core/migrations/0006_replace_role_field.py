import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("core", "0005_move_users_to_roles")]

    operations = [
        # A default so this can be reversed: the column comes back filled, then 0005 sets it.
        migrations.AlterField(
            model_name="user",
            name="role",
            field=models.CharField(default="staff", max_length=20),
        ),
        migrations.RemoveField(model_name="user", name="role"),
        migrations.RenameField(model_name="user", old_name="new_role", new_name="role"),
        migrations.AlterField(
            model_name="user",
            name="role",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.PROTECT,
                related_name="users",
                to="core.role",
            ),
        ),
        migrations.AddConstraint(
            model_name="user",
            constraint=models.CheckConstraint(
                condition=models.Q(("is_superuser", True), ("role__isnull", False), _connector="OR"),
                name="user_role_required_unless_superuser",
            ),
        ),
    ]
