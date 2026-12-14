"""Read-only admin for platform support. All changes go through the API/services."""

from django.contrib import admin

from invoicing.models import Customer, Invoice, Payment, Section


class ReadOnlyAdmin(admin.ModelAdmin):
    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(Section)
class SectionAdmin(ReadOnlyAdmin):
    list_display = ["name", "organization", "is_active"]
    list_filter = ["organization"]


@admin.register(Customer)
class CustomerAdmin(ReadOnlyAdmin):
    list_display = ["name", "mobile", "organization"]
    list_filter = ["organization"]
    search_fields = ["mobile", "name"]


@admin.register(Invoice)
class InvoiceAdmin(ReadOnlyAdmin):
    list_display = ["memo_no", "organization", "date", "customer_name", "total", "status"]
    list_filter = ["organization", "status"]
    search_fields = ["customer_mobile"]


@admin.register(Payment)
class PaymentAdmin(ReadOnlyAdmin):
    list_display = ["invoice", "organization", "kind", "amount", "method", "paid_at"]
    list_filter = ["organization", "kind", "method"]
