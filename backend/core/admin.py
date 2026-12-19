from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from core.models import Organization, User
from core.services import create_default_roles


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ["name", "phone", "is_active", "created_at"]
    search_fields = ["name"]

    def save_model(self, request, obj, form, change):
        super().save_model(request, obj, form, change)
        if not change:
            create_default_roles(obj)


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ["username", "organization", "role", "is_active"]
    list_filter = ["organization", "role", "is_active"]
    list_select_related = ["organization", "role"]
    fieldsets = (
        *(BaseUserAdmin.fieldsets or ()),
        ("Tenant", {"fields": ("organization", "role")}),
    )
    add_fieldsets = (
        *BaseUserAdmin.add_fieldsets,
        ("Tenant", {"fields": ("organization", "role")}),
    )
