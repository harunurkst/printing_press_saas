"""Read-only admin for platform support. All changes go through the API/services."""

from django.contrib import admin

from finance.models import Category, Entry
from invoicing.admin import ReadOnlyAdmin


@admin.register(Category)
class CategoryAdmin(ReadOnlyAdmin):
    list_display = ["name", "kind", "organization", "is_active"]
    list_filter = ["organization", "kind"]


@admin.register(Entry)
class EntryAdmin(ReadOnlyAdmin):
    list_display = ["date", "kind", "category", "amount", "method", "organization", "voided_at"]
    list_filter = ["organization", "kind", "method"]
