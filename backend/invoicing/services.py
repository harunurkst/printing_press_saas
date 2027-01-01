"""Invoice business rules. Every write to invoicing data goes through these functions."""

from collections.abc import Iterator
from contextlib import contextmanager
from dataclasses import dataclass
from datetime import date as Date
from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models import Exists, Max, OuterRef, Subquery, Sum, Value
from django.db.models.functions import Coalesce
from django.utils import timezone

from core.exceptions import BusinessError
from core.models import Organization, User
from core.validators import normalize_mobile
from invoicing.models import (
    ZERO,
    Customer,
    DueDateChange,
    Invoice,
    InvoiceChange,
    InvoiceItem,
    InvoiceStatus,
    OrderStatus,
    Payment,
    PaymentKind,
    PaymentMethod,
    Section,
    money_field,
    signed_amount,
)

CENT = Decimal("0.01")
REMIND_DAYS_AHEAD = 3


@dataclass(frozen=True)
class CustomerInput:
    mobile: str
    name: str = ""
    address: str = ""


@dataclass(frozen=True)
class ItemInput:
    description: str
    quantity: Decimal | None
    unit_price: Decimal | None
    section_id: int
    gsm: int | None = None  # paper weight; not every line is paper
    line_total: Decimal | None = None  # typed by hand, only when there is no unit_price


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


def _check_date(value: Date) -> None:
    if value > timezone.localdate():
        raise BusinessError("Memo date cannot be in the future.", field="date")


def _check_promised_dates(memo_date: Date, **promised: Date | None) -> None:
    for field, value in promised.items():
        if value is not None and value < memo_date:
            raise BusinessError("This date cannot be before the memo date.", field=field)


def _line_total(item: ItemInput) -> Decimal:
    """Quantity x rate, or the price typed in by hand. Never both, so neither can disagree."""
    if item.quantity is not None and item.quantity <= 0:
        raise BusinessError("Quantity must be above 0.", field="items")
    if item.unit_price is None:
        if item.line_total is None or item.line_total < 0:
            raise BusinessError("Enter a rate, or the total price of the item.", field="items")
        return _money(item.line_total)
    if item.quantity is None or item.unit_price < 0 or item.line_total is not None:
        raise BusinessError("Enter either quantity and rate, or only the price.", field="items")
    return _money(item.quantity * item.unit_price)


def _build_items(org: Organization, items: list[ItemInput]) -> tuple[list[InvoiceItem], Decimal]:
    if not items:
        raise BusinessError("Add at least one item.", field="items")
    wanted = {item.section_id for item in items}
    usable = set(
        Section.objects.filter(organization=org, pk__in=wanted, is_active=True).values_list(
            "pk", flat=True
        )
    )
    if wanted - usable:
        raise BusinessError("Choose a valid section for every item.", field="items")
    rows = []
    for position, item in enumerate(items, start=1):
        rows.append(
            InvoiceItem(
                position=position,
                section_id=item.section_id,
                description=item.description.strip(),
                quantity=item.quantity,
                unit_price=item.unit_price,
                line_total=_line_total(item),
                gsm=item.gsm,
            )
        )
    return rows, sum((r.line_total for r in rows), ZERO)


def _check_discount(discount: Decimal, subtotal: Decimal) -> None:
    if discount < 0 or discount > subtotal:
        raise BusinessError("Discount must be between 0 and the subtotal.", field="discount")


# What the edit history follows. Customer details are a snapshot that never changes.
TRACKED_FIELDS = (
    "date",
    "delivery_date",
    "payment_due_date",
    "discount",
    "total",
    "note",
    "order_status",
    "status",
    "cancel_reason",
    "assigned_to",
    "channel",
)


def _plain(value: object) -> str | None:
    """A stored value as JSON keeps it (dates and money as strings)."""
    if value is None:
        return None
    return value.isoformat() if isinstance(value, Date) else str(value)


def _snapshot(invoice_id: int) -> dict:
    # Read back from the database, so both sides of a comparison are formatted alike.
    invoice = Invoice.objects.prefetch_related("items__section").get(pk=invoice_id)
    values: dict = {field: _plain(getattr(invoice, field)) for field in TRACKED_FIELDS}
    values["items"] = [
        {
            "section": item.section.name,
            "description": item.description,
            "gsm": item.gsm,
            "quantity": _plain(item.quantity),
            "unit_price": _plain(item.unit_price),
            "line_total": _plain(item.line_total),
        }
        for item in invoice.items.all()
    ]
    return values


@contextmanager
def _recording_changes(org: Organization, user: User, invoice: Invoice) -> Iterator[None]:
    """Keep what the block changed on the memo. Use inside the transaction that changes it."""
    before = _snapshot(invoice.pk)
    yield
    after = _snapshot(invoice.pk)
    changes = [
        {"field": field, "old": old, "new": after[field]}
        for field, old in before.items()
        if old != after[field]
    ]
    if changes:
        InvoiceChange.objects.create(
            organization=org, created_by=user, invoice=invoice, changes=changes
        )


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
    collected_on: Invoice | None = None,
) -> Payment:
    return Payment.objects.create(
        organization=org,
        created_by=user,
        invoice=invoice,
        kind=kind,
        amount=amount,
        method=method,
        note=note,
        collected_on=collected_on,
    )


def _older_memos(invoice: Invoice):
    """The same customer's active memos issued before this one, oldest first."""
    return Invoice.objects.filter(
        organization_id=invoice.organization_id,
        customer_id=invoice.customer_id,
        status=InvoiceStatus.ACTIVE,
        memo_no__lt=invoice.memo_no,
    ).order_by("memo_no")


def _lock_older_dues(invoice: Invoice) -> list[tuple[Invoice, Decimal]]:
    """Row-lock the older memos and return those still unpaid, with what each one owes.

    Always locked oldest first, so two payments for one customer can't deadlock.
    """
    ids = [memo.pk for memo in _older_memos(invoice).select_for_update()]
    # Balances are read after the locks are held, so they include anything just committed.
    unpaid = Invoice.objects.with_balance().filter(pk__in=ids, due__gt=0).order_by("memo_no")
    return [(memo, memo.due) for memo in unpaid]


def _pay_oldest_first(
    org: Organization,
    user: User,
    invoice: Invoice,
    dues: list[tuple[Invoice, Decimal]],
    *,
    amount: Decimal,
    method: str,
    note: str,
) -> Payment:
    """Split `amount` over `dues` in order. Money for an older memo records `invoice` as the
    memo it was collected on, so both memos show where it went."""
    payments = []
    for memo, owed in dues:
        part = min(amount, owed)
        if part <= 0:
            continue
        payments.append(
            _record_payment(
                org,
                user,
                memo,
                amount=part,
                method=method,
                note=note,
                collected_on=None if memo.pk == invoice.pk else invoice,
            )
        )
        amount -= part
    return payments[-1]


def previous_memos(invoice: Invoice) -> list[Invoice]:
    """Older dues shown on a memo. Derived from payments, nothing is stored or re-billed.

    Each returned memo has `due` (unpaid now) and `carried` (what this memo brought forward:
    `due` plus what was collected on this memo), so a paid-off amount still adds up in print.
    """
    if invoice.status != InvoiceStatus.ACTIVE:
        return []
    collected = dict(
        Payment.objects.filter(collected_on=invoice)
        .values_list("invoice_id")
        .annotate(s=Sum(signed_amount()))
        .order_by()
    )
    memos = []
    for memo in _older_memos(invoice).with_balance():
        memo.carried = memo.due + collected.get(memo.pk, ZERO)
        if memo.carried > 0:
            memos.append(memo)
    return memos


@transaction.atomic
def create_invoice(
    org: Organization,
    user: User,
    *,
    customer: CustomerInput,
    items: list[ItemInput],
    discount: Decimal = ZERO,
    date: Date | None = None,
    note: str = "",
    advance: Decimal = ZERO,
    advance_method: str = PaymentMethod.CASH,
    delivery_date: Date | None = None,
    payment_due_date: Date | None = None,
    assigned_to: str = "",
    channel: str = "",
) -> Invoice:
    date = date or timezone.localdate()
    _check_date(date)
    _check_promised_dates(date, delivery_date=delivery_date, payment_due_date=payment_due_date)
    rows, subtotal = _build_items(org, items)
    _check_discount(discount, subtotal)
    total = subtotal - discount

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
        delivery_date=delivery_date,
        payment_due_date=payment_due_date,
        subtotal=subtotal,
        discount=discount,
        total=total,
        note=note.strip(),
        assigned_to=assigned_to.strip(),
        channel=channel,
    )
    for row in rows:
        row.invoice = invoice
    InvoiceItem.objects.bulk_create(rows)

    # Raising here rolls the whole memo back.
    dues = _lock_older_dues(invoice)
    payable = total + sum((owed for _, owed in dues), ZERO)
    if advance < 0 or advance > payable:
        raise BusinessError(
            f"Advance must be between 0 and {payable} (this memo plus previous due).",
            field="advance",
        )
    if advance > 0:
        _pay_oldest_first(
            org,
            user,
            invoice,
            [*dues, (invoice, total)],
            amount=advance,
            method=advance_method,
            note="Advance",
        )
    return invoice


@transaction.atomic
def update_invoice(
    org: Organization,
    user: User,
    invoice_id: int,
    *,
    items: list[ItemInput],
    discount: Decimal,
    date: Date,
    note: str,
    delivery_date: Date | None = None,
    payment_due_date: Date | None = None,
    assigned_to: str = "",
    channel: str = "",
) -> Invoice:
    invoice = _locked_invoice(org, invoice_id)
    _check_date(date)
    _check_promised_dates(date, delivery_date=delivery_date, payment_due_date=payment_due_date)
    rows, subtotal = _build_items(org, items)
    _check_discount(discount, subtotal)
    total = subtotal - discount
    paid = _paid(invoice)
    if total < paid:
        raise BusinessError(f"Total cannot be less than the {paid} already paid.", field="items")

    with _recording_changes(org, user, invoice):
        invoice.date, invoice.delivery_date = date, delivery_date
        _change_due_date(org, user, invoice, payment_due_date)
        invoice.subtotal, invoice.discount, invoice.total = subtotal, discount, total
        invoice.note = note.strip()
        invoice.assigned_to, invoice.channel = assigned_to.strip(), channel
        invoice.save()
        invoice.items.all().delete()
        for row in rows:
            row.invoice = invoice
        InvoiceItem.objects.bulk_create(rows)
    return invoice


def _change_due_date(org: Organization, user: User, invoice: Invoice, date: Date | None) -> None:
    """Set the promised payment date and keep the old one in the memo's history."""
    if date == invoice.payment_due_date:
        return
    DueDateChange.objects.create(
        organization=org,
        created_by=user,
        invoice=invoice,
        old_date=invoice.payment_due_date,
        new_date=date,
    )
    invoice.payment_due_date = date
    invoice.save(update_fields=["payment_due_date", "updated_at"])


def _check_next_due_date(invoice: Invoice, date: Date | None, field: str) -> None:
    # An old promise may stay as it is; a new one is for today or later.
    if date and date != invoice.payment_due_date and date < timezone.localdate():
        raise BusinessError("The next payment date cannot be in the past.", field=field)


@transaction.atomic
def set_payment_due_date(
    org: Organization, user: User, invoice_id: int, *, date: Date | None
) -> Invoice:
    """The customer promised another day for what is left (None = no date agreed)."""
    invoice = _locked_invoice(org, invoice_id)
    if invoice.total - _paid(invoice) <= 0:
        raise BusinessError("This memo is fully paid, so it needs no payment date.")
    _check_next_due_date(invoice, date, "payment_due_date")
    with _recording_changes(org, user, invoice):
        _change_due_date(org, user, invoice, date)
    return invoice


@transaction.atomic
def set_order_status(org: Organization, user: User, invoice_id: int, *, status: str) -> Invoice:
    """Move the job to any stage; staff may step back (e.g. Ready -> Working for a reprint)."""
    invoice = _locked_invoice(org, invoice_id)
    with _recording_changes(org, user, invoice):
        invoice.order_status = OrderStatus(status)
        invoice.save(update_fields=["order_status", "updated_at"])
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
    next_due_date: Date | None = None,
) -> Payment:
    """Take money on a memo. The customer's older dues are paid first, then this memo.

    `next_due_date` is when the rest is promised; None keeps the current date, and it is
    ignored when nothing is left to pay.
    """
    target = Invoice.objects.get(organization=org, pk=invoice_id)
    dues = _lock_older_dues(target)  # before the memo itself: locks go oldest first
    invoice = _locked_invoice(org, invoice_id)  # lock => concurrent payments can't overpay
    if amount <= 0:
        raise BusinessError("Amount must be more than 0.", field="amount")
    dues.append((invoice, invoice.total - _paid(invoice)))
    payable = sum((owed for _, owed in dues), ZERO)
    if amount > payable:
        raise BusinessError(f"Amount cannot be more than the due ({payable}).", field="amount")
    if next_due_date and amount < payable:
        _check_next_due_date(invoice, next_due_date, "next_due_date")
        with _recording_changes(org, user, invoice):
            _change_due_date(org, user, invoice, next_due_date)
    return _pay_oldest_first(
        org, user, invoice, dues, amount=amount, method=method, note=note.strip()
    )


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
    with _recording_changes(org, user, invoice):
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


def open_memos(customer: Customer):
    """The customer's unpaid memos, oldest first: what a new memo would carry forward."""
    return (
        Invoice.objects.with_balance()
        .filter(customer=customer, status=InvoiceStatus.ACTIVE, due__gt=0)
        .order_by("memo_no")
    )


def latest_due_memo(invoice: Invoice) -> Invoice | None:
    """The customer's newest unpaid memo if it is newer than this one: its payment date counts
    instead of this memo's."""
    return open_memos(invoice.customer).filter(memo_no__gt=invoice.memo_no).last()


def payment_reminders(org: Organization, *, no_date: bool = False):
    """One row per customer who owes money: their newest unpaid memo, with `customer_due`.

    A newer memo silences the dates of older ones, but `customer_due` still includes them.
    Lists dates that have passed or come within REMIND_DAYS_AHEAD, earliest first; with
    `no_date`, the customers whose newest unpaid memo has no date, so no due is forgotten.
    """
    unpaid = Invoice.objects.with_balance().filter(status=InvoiceStatus.ACTIVE, due__gt=0)
    newer = unpaid.filter(customer=OuterRef("customer"), memo_no__gt=OuterRef("memo_no"))
    latest = unpaid.filter(~Exists(newer), organization=org)
    if no_date:
        latest = latest.filter(payment_due_date__isnull=True).order_by("memo_no")
    else:
        until = timezone.localdate() + timedelta(days=REMIND_DAYS_AHEAD)
        latest = latest.filter(payment_due_date__lte=until).order_by("payment_due_date", "memo_no")

    billed = (
        Invoice.objects.filter(status=InvoiceStatus.ACTIVE, customer=OuterRef("customer"))
        .order_by()
        .values("customer")
        .annotate(s=Sum("total"))
        .values("s")
    )
    paid = (
        Payment.objects.filter(
            invoice__status=InvoiceStatus.ACTIVE, invoice__customer=OuterRef("customer")
        )
        .order_by()
        .values("invoice__customer")
        .annotate(s=Sum(signed_amount()))
        .values("s")
    )
    return latest.annotate(
        customer_due=Subquery(billed)
        - Coalesce(Subquery(paid), Value(ZERO), output_field=money_field())
    )


def delivery_reminders(
    org: Organization,
    *,
    date_from: Date | None = None,
    date_to: Date | None = None,
    order_status: str | None = None,
):
    """Active memos with a promised delivery date, earliest first.

    Without dates: the ones overdue or due within REMIND_DAYS_AHEAD. Without a status: every
    job not delivered yet; a status (Delivered too) shows only that stage.
    """
    memos = Invoice.objects.filter(
        organization=org, status=InvoiceStatus.ACTIVE, delivery_date__isnull=False
    )
    if order_status:
        memos = memos.filter(order_status=order_status)
    else:
        memos = memos.exclude(order_status=OrderStatus.DELIVERED)
    if date_from is None and date_to is None:
        date_to = timezone.localdate() + timedelta(days=REMIND_DAYS_AHEAD)
    if date_from is not None:
        memos = memos.filter(delivery_date__gte=date_from)
    if date_to is not None:
        memos = memos.filter(delivery_date__lte=date_to)
    return memos.order_by("delivery_date", "memo_no")


def customer_due(customer: Customer) -> Decimal:
    """Total still owed by a customer across their active memos."""
    return outstanding_due(customer.organization, customer=customer)
