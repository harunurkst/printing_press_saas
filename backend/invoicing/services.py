"""Invoice business rules. Every write to invoicing data goes through these functions."""

from dataclasses import dataclass
from datetime import date as Date
from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Max, Sum
from django.utils import timezone

from core.exceptions import BusinessError
from core.models import Organization, User
from core.validators import normalize_mobile
from invoicing.models import (
    ZERO,
    Customer,
    Invoice,
    InvoiceItem,
    InvoiceStatus,
    Payment,
    PaymentKind,
    PaymentMethod,
    Section,
    signed_amount,
)

CENT = Decimal("0.01")


@dataclass(frozen=True)
class CustomerInput:
    mobile: str
    name: str = ""
    address: str = ""


@dataclass(frozen=True)
class ItemInput:
    description: str
    quantity: Decimal
    unit_price: Decimal
    gsm: int | None = None  # paper weight; not every line is paper


def _money(value: Decimal) -> Decimal:
    return value.quantize(CENT, rounding=ROUND_HALF_UP)


def _locked_invoice(org: Organization, invoice_id: int) -> Invoice:
    """Fetch and row-lock an invoice of this org. Other orgs' ids raise DoesNotExist (-> 404)."""
    invoice = Invoice.objects.select_for_update().get(organization=org, pk=invoice_id)
    if invoice.status != InvoiceStatus.ACTIVE:
        raise BusinessError("This memo is cancelled and can no longer be changed.")
    return invoice


def _paid(invoice: Invoice) -> Decimal:
    return Invoice.objects.with_balance().values_list("paid", flat=True).get(pk=invoice.pk)


def _section(org: Organization, section_id: int) -> Section:
    try:
        return Section.objects.get(organization=org, pk=section_id, is_active=True)
    except Section.DoesNotExist:
        raise BusinessError("Choose a valid section.", field="section") from None


def _check_date(value: Date) -> None:
    if value > timezone.localdate():
        raise BusinessError("Memo date cannot be in the future.", field="date")


def _build_items(items: list[ItemInput]) -> tuple[list[InvoiceItem], Decimal]:
    if not items:
        raise BusinessError("Add at least one item.", field="items")
    rows = []
    for position, item in enumerate(items, start=1):
        if item.quantity <= 0 or item.unit_price < 0:
            raise BusinessError("Quantity must be above 0 and price not negative.", field="items")
        rows.append(
            InvoiceItem(
                position=position,
                description=item.description.strip(),
                quantity=item.quantity,
                unit_price=item.unit_price,
                line_total=_money(item.quantity * item.unit_price),
                gsm=item.gsm,
            )
        )
    return rows, sum((r.line_total for r in rows), ZERO)


def _check_discount(discount: Decimal, subtotal: Decimal) -> None:
    if discount < 0 or discount > subtotal:
        raise BusinessError("Discount must be between 0 and the subtotal.", field="discount")


def _upsert_customer(org: Organization, user: User, data: CustomerInput) -> Customer:
    try:
        mobile = normalize_mobile(data.mobile)
    except ValidationError as exc:
        raise BusinessError(exc.messages[0], field="customer.mobile") from None
    name, address = data.name.strip(), data.address.strip()

    customer = Customer.objects.filter(organization=org, mobile=mobile).first()
    if customer is None:
        if not name:
            raise BusinessError("Enter the customer's name.", field="customer.name")
        return Customer.objects.create(
            organization=org, created_by=user, mobile=mobile, name=name, address=address
        )
    # Latest details typed at the counter win, but blanks never wipe saved data.
    changed = False
    if name and name != customer.name:
        customer.name, changed = name, True
    if address and address != customer.address:
        customer.address, changed = address, True
    if changed:
        customer.save(update_fields=["name", "address", "updated_at"])
    return customer


def _record_payment(
    org: Organization,
    user: User,
    invoice: Invoice,
    *,
    amount: Decimal,
    method: str,
    note: str = "",
    kind: str = PaymentKind.PAYMENT,
) -> Payment:
    return Payment.objects.create(
        organization=org,
        created_by=user,
        invoice=invoice,
        kind=kind,
        amount=amount,
        method=method,
        note=note,
    )


@transaction.atomic
def create_invoice(
    org: Organization,
    user: User,
    *,
    customer: CustomerInput,
    section_id: int,
    items: list[ItemInput],
    discount: Decimal = ZERO,
    date: Date | None = None,
    note: str = "",
    advance: Decimal = ZERO,
    advance_method: str = PaymentMethod.CASH,
) -> Invoice:
    date = date or timezone.localdate()
    _check_date(date)
    section = _section(org, section_id)
    rows, subtotal = _build_items(items)
    _check_discount(discount, subtotal)
    total = subtotal - discount
    if advance < 0 or advance > total:
        raise BusinessError("Advance must be between 0 and the memo total.", field="advance")

    # Serialize memo numbering per organization. FOR NO KEY UPDATE doesn't block other
    # transactions inserting rows that reference this organization.
    Organization.objects.select_for_update(no_key=True).get(pk=org.pk)
    last = Invoice.objects.filter(organization=org).aggregate(m=Max("memo_no"))["m"] or 0

    cust = _upsert_customer(org, user, customer)
    invoice = Invoice.objects.create(
        organization=org,
        created_by=user,
        memo_no=last + 1,
        date=date,
        customer=cust,
        customer_name=cust.name,
        customer_mobile=cust.mobile,
        customer_address=cust.address,
        section=section,
        subtotal=subtotal,
        discount=discount,
        total=total,
        note=note.strip(),
    )
    for row in rows:
        row.invoice = invoice
    InvoiceItem.objects.bulk_create(rows)
    if advance > 0:
        _record_payment(org, user, invoice, amount=advance, method=advance_method, note="Advance")
    return invoice


@transaction.atomic
def update_invoice(
    org: Organization,
    user: User,
    invoice_id: int,
    *,
    section_id: int,
    items: list[ItemInput],
    discount: Decimal,
    date: Date,
    note: str,
) -> Invoice:
    invoice = _locked_invoice(org, invoice_id)
    _check_date(date)
    section = _section(org, section_id)
    rows, subtotal = _build_items(items)
    _check_discount(discount, subtotal)
    total = subtotal - discount
    paid = _paid(invoice)
    if total < paid:
        raise BusinessError(f"Total cannot be less than the {paid} already paid.", field="items")

    invoice.section = section
    invoice.date = date
    invoice.subtotal, invoice.discount, invoice.total = subtotal, discount, total
    invoice.note = note.strip()
    invoice.save()
    invoice.items.all().delete()
    for row in rows:
        row.invoice = invoice
    InvoiceItem.objects.bulk_create(rows)
    return invoice


@transaction.atomic
def add_payment(
    org: Organization,
    user: User,
    invoice_id: int,
    *,
    amount: Decimal,
    method: str,
    note: str = "",
) -> Payment:
    invoice = _locked_invoice(org, invoice_id)  # lock => concurrent payments can't overpay
    if amount <= 0:
        raise BusinessError("Amount must be more than 0.", field="amount")
    due = invoice.total - _paid(invoice)
    if amount > due:
        raise BusinessError(f"Amount cannot be more than the due ({due}).", field="amount")
    return _record_payment(org, user, invoice, amount=amount, method=method, note=note.strip())


@transaction.atomic
def cancel_invoice(
    org: Organization,
    user: User,
    invoice_id: int,
    *,
    reason: str,
    refund_method: str = PaymentMethod.CASH,
) -> Invoice:
    invoice = _locked_invoice(org, invoice_id)
    reason = reason.strip()
    if not reason:
        raise BusinessError("Enter a reason for cancelling.", field="reason")
    paid = _paid(invoice)
    if paid > 0:
        _record_payment(
            org,
            user,
            invoice,
            amount=paid,
            method=refund_method,
            kind=PaymentKind.REFUND,
            note="Refund on cancel",
        )
    invoice.status = InvoiceStatus.CANCELLED
    invoice.cancel_reason = reason
    invoice.cancelled_at = timezone.now()
    invoice.cancelled_by = user
    invoice.save(
        update_fields=["status", "cancel_reason", "cancelled_at", "cancelled_by", "updated_at"]
    )
    return invoice


def outstanding_due(org: Organization, **invoice_filters) -> Decimal:
    """What customers owe right now on active memos, optionally narrowed (e.g. customer=c)."""
    invoices = Invoice.objects.filter(
        organization=org, status=InvoiceStatus.ACTIVE, **invoice_filters
    )
    billed = invoices.aggregate(s=Sum("total"))["s"] or ZERO
    paid = (
        Payment.objects.filter(invoice__in=invoices).aggregate(s=Sum(signed_amount()))["s"] or ZERO
    )
    return billed - paid


def customer_due(customer: Customer) -> Decimal:
    """Total still owed by a customer across their active memos."""
    return outstanding_due(customer.organization, customer=customer)
