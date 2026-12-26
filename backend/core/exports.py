"""A press's whole data as spreadsheet files, and the daily email that carries them.

A copy for the owner to read if the server is ever lost; it is not what the system is
restored from (that is the database backup, deploy/backup.sh).
"""

import csv
import io
import zipfile
from collections.abc import Iterable

from django.core.mail import EmailMessage
from django.utils import timezone

from core.models import Organization
from finance.models import Entry
from inventory.models import StockItem, StockMovement
from invoicing.models import Customer, Invoice, InvoiceItem, Payment

# Mail servers refuse large messages, and an attachment grows by a third when encoded.
MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024

Table = tuple[list[str], Iterable[list]]


class ExportTooLarge(Exception):
    pass


def _text(value: str | None) -> str:
    """Typed-in text, made safe to open: Excel runs a cell starting with = + - @ as a formula."""
    text = value or ""
    return f"'{text}" if text[:1] in ("=", "+", "-", "@") else text


def _mobile(value: str) -> str:
    """Written as text so Excel keeps the leading 0 of 017..."""
    return f'="{value}"'


def _local(moment) -> str:
    return timezone.localtime(moment).strftime("%Y-%m-%d %H:%M") if moment else ""


def _memos(org: Organization) -> Table:
    header = [
        "memo_no",
        "date",
        "customer_name",
        "customer_mobile",
        "customer_address",
        "subtotal",
        "discount",
        "total",
        "paid",
        "due",
        "status",
        "order_status",
        "delivery_date",
        "payment_due_date",
        "assigned_to",
        "channel",
        "note",
        "cancel_reason",
    ]
    memos = Invoice.objects.with_balance().filter(organization=org).order_by("memo_no")
    rows = (
        [
            m.memo_no,
            m.date,
            _text(m.customer_name),
            _mobile(m.customer_mobile),
            _text(m.customer_address),
            m.subtotal,
            m.discount,
            m.total,
            # Derived sums: fixed to 2 places here, as the API does, whatever the database sends.
            f"{m.paid:.2f}",  # type: ignore[attr-defined]
            f"{m.due:.2f}",  # type: ignore[attr-defined]
            m.status,
            m.order_status,
            m.delivery_date,
            m.payment_due_date,
            _text(m.assigned_to),
            m.channel,
            _text(m.note),
            _text(m.cancel_reason),
        ]
        for m in memos.iterator()
    )
    return header, rows


def _memo_items(org: Organization) -> Table:
    header = [
        "memo_no",
        "line",
        "section",
        "description",
        "gsm",
        "quantity",
        "rate",
        "amount",
    ]
    items = (
        InvoiceItem.objects.filter(invoice__organization=org)
        .order_by("invoice__memo_no", "position")
        .values_list(
            "invoice__memo_no",
            "position",
            "section__name",
            "description",
            "gsm",
            "quantity",
            "unit_price",
            "line_total",
        )
    )
    rows = (
        [memo_no, line, _text(section), _text(description), gsm, quantity, rate, amount]
        for memo_no, line, section, description, gsm, quantity, rate, amount in items.iterator()
    )
    return header, rows


def _payments(org: Organization) -> Table:
    header = [
        "memo_no",
        "kind",
        "amount",
        "method",
        "paid_at",
        "note",
        "taken_on_memo_no",
        "received_by",
    ]
    payments = (
        Payment.objects.filter(organization=org)
        .order_by("paid_at", "id")
        .values_list(
            "invoice__memo_no",
            "kind",
            "amount",
            "method",
            "paid_at",
            "note",
            "collected_on__memo_no",
            "created_by__username",
        )
    )
    rows = (
        [memo_no, kind, amount, method, _local(paid_at), _text(note), taken_on, _text(by)]
        for memo_no, kind, amount, method, paid_at, note, taken_on, by in payments.iterator()
    )
    return header, rows


def _customers(org: Organization) -> Table:
    customers = Customer.objects.filter(organization=org).values_list("mobile", "name", "address")
    rows = (
        [_mobile(mobile), _text(name), _text(address)]
        for mobile, name, address in customers.iterator()
    )
    return ["mobile", "name", "address"], rows


def _stock_items(org: Organization) -> Table:
    items = StockItem.objects.with_on_hand().filter(organization=org)
    rows = (
        [_text(i.name), i.unit, i.reorder_level, f"{i.on_hand:.3f}", "yes" if i.is_active else "no"]  # type: ignore[attr-defined]
        for i in items.iterator()
    )
    return ["name", "unit", "reorder_level", "on_hand", "active"], rows


def _stock_movements(org: Organization) -> Table:
    movements = (
        StockMovement.objects.filter(organization=org)
        .order_by("date", "id")
        .values_list("date", "item__name", "type", "quantity", "unit_cost", "note")
    )
    rows = (
        [date, _text(item), kind, quantity, unit_cost, _text(note)]
        for date, item, kind, quantity, unit_cost, note in movements.iterator()
    )
    return ["date", "item", "type", "quantity", "unit_cost", "note"], rows


def _expenses_and_income(org: Organization) -> Table:
    header = ["date", "kind", "category", "amount", "method", "note", "voided_at", "void_reason"]
    entries = (
        Entry.objects.filter(organization=org)
        .order_by("date", "id")
        .values_list(
            "date", "kind", "category__name", "amount", "method", "note", "voided_at", "void_reason"
        )
    )
    rows = (
        [date, kind, _text(category), amount, method, _text(note), _local(voided), _text(reason)]
        for date, kind, category, amount, method, note, voided, reason in entries.iterator()
    )
    return header, rows


TABLES = {
    "memos.csv": _memos,
    "memo_items.csv": _memo_items,
    "payments.csv": _payments,
    "customers.csv": _customers,
    "stock_items.csv": _stock_items,
    "stock_movements.csv": _stock_movements,
    "expenses_and_income.csv": _expenses_and_income,
}


def build_export(org: Organization) -> bytes:
    """A zip of CSV files holding everything this press has entered, and nobody else's."""
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, table in TABLES.items():
            header, rows = table(org)
            text = io.StringIO()
            writer = csv.writer(text)
            writer.writerow(header)
            writer.writerows(rows)
            # The byte-order mark makes Excel read Bangla as UTF-8.
            zf.writestr(name, "\ufeff" + text.getvalue())
    return archive.getvalue()


def send_daily_export(org: Organization) -> None:
    """Email the press's export to its backup address (the caller checks it is confirmed)."""
    today = timezone.localdate()
    subject = f"{org.name}: daily backup {today:%d/%m/%Y}"
    data = build_export(org)
    if len(data) > MAX_ATTACHMENT_BYTES:
        EmailMessage(
            subject,
            "Your data has grown too large to send by email, so today's backup is not "
            "attached. Please contact support to set up another way to receive it.",
            to=[org.backup_email],
        ).send()
        raise ExportTooLarge(f"{len(data)} bytes")
    message = EmailMessage(
        subject,
        "Attached is a copy of everything your press has entered up to today: memos, "
        "payments, customers, stock, expenses and other income. Open the files in Excel.\n"
        "Keep this email; it holds your customers' names and mobile numbers, so do not "
        "forward it.\n\n"
        "সংযুক্ত ফাইলে আজ পর্যন্ত আপনার প্রেসের সব তথ্য আছে। ফাইলগুলো Excel-এ খুলুন।",
        to=[org.backup_email],
    )
    message.attach(f"backup-{today}.zip", data, "application/zip")
    message.send()
