"""Read-only admin for platform support. All changes go through the API/services."""

from django.contrib import admin

from inventory.models import StockItem, StockMovement
from invoicing.admin import ReadOnlyAdmin


@admin.register(StockItem)
class StockItemAdmin(ReadOnlyAdmin):
    list_display = ["name", "unit", "reorder_level", "organization", "is_active"]
    list_filter = ["organization", "unit"]
    search_fields = ["name"]


@admin.register(StockMovement)
class StockMovementAdmin(ReadOnlyAdmin):
    list_display = ["date", "item", "type", "quantity", "unit_cost", "organization"]
    list_filter = ["organization", "type"]
