"""A press's data for one day or one week as spreadsheet files, and the email that carries them.

A copy for the owner to read if the server is ever lost; it is not what the system is
restored from (that is the database backup, deploy/backup.sh). Each email holds only its own
period, so together the emails hold everything without repeating it.
"""

import csv
import datetime
import io
import zipfile
from collections.abc import Iterable

from django.core.mail import EmailMessage
from django.db.models import Q
from django.utils import timezone

from core.models import BackupFrequency, Organization
from finance.models import Entry
from inventory.models import StockItem, StockMovement
from invoicing.models import Customer, Invoice, InvoiceItem, Payment

# Mail servers refuse large messages, and an attachment grows by a third when encoded.
MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024

Table = tuple[list[str], Iterable[list]]

# The weekly email goes out on Thursday, the last working day of a Bangladeshi week.
WEEKLY_SEND_DAY = 3  # Monday is 0


def backup_period(
    frequency: str, today: datetime.date
) -> tuple[datetime.date, datetime.date] | None:
    """The days today's email covers, or None when this press gets no email today."""
    if frequency == BackupFrequency.WEEKLY:
        if today.weekday() != WEEKLY_SEND_DAY:
            return None
        return today - datetime.timedelta(days=6), today
    return today, today


def _in_period(start: datetime.date, end: datetime.date, dated: str = "") -> Q:
    """Rows dated in the period, or entered or changed in it.

    The second part catches a memo cancelled today or an entry typed in late for last
    month: it is the day's work even though its own date is older.
    """
    changed = Q(updated_at__date__range=(start, end))
    return changed | Q(**{f"{dated}__range": (start, end)}) if dated else changed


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


def _memos(org: Organization, start: datetime.date, end: datetime.date) -> Table:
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
    memos = (
        Invoice.objects.with_balance()
        .filter(_in_period(start, end, "date"), organization=org)
        .order_by("memo_no")
    )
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


def _memo_items(org: Organization, start: datetime.date, end: datetime.date) -> Table:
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
        InvoiceItem.objects.filter(
            invoice__in=Invoice.objects.filter(
                _in_period(start, end, "date"), organization=org
            ).values("pk")
        )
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


def _payments(org: Organization, start: datetime.date, end: datetime.date) -> Table:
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
        Payment.objects.filter(_in_period(start, end, "paid_at__date"), organization=org)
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


def _customers(org: Organization, start: datetime.date, end: datetime.date) -> Table:
    customers = Customer.objects.filter(_in_period(start, end), organization=org).values_list(
        "mobile", "name", "address"
    )
    rows = (
        [_mobile(mobile), _text(name), _text(address)]
        for mobile, name, address in customers.iterator()
    )
    return ["mobile", "name", "address"], rows


def _stock_items(org: Organization, start: datetime.date, end: datetime.date) -> Table:
    moved = StockMovement.objects.filter(_in_period(start, end, "date"), organization=org)
    items = StockItem.objects.with_on_hand().filter(
        _in_period(start, end) | Q(pk__in=moved.values("item_id")), organization=org
    )
    rows = (
        [_text(i.name), i.unit, i.reorder_level, f"{i.on_hand:.3f}", "yes" if i.is_active else "no"]  # type: ignore[attr-defined]
        for i in items.iterator()
    )
    return ["name", "unit", "reorder_level", "on_hand", "active"], rows


def _stock_movements(org: Organization, start: datetime.date, end: datetime.date) -> Table:
    movements = (
        StockMovement.objects.filter(_in_period(start, end, "date"), organization=org)
        .order_by("date", "id")
        .values_list("date", "item__name", "type", "quantity", "unit_cost", "note")
    )
    rows = (
        [date, _text(item), kind, quantity, unit_cost, _text(note)]
        for date, item, kind, quantity, unit_cost, note in movements.iterator()
    )
    return ["date", "item", "type", "quantity", "unit_cost", "note"], rows


def _expenses_and_income(org: Organization, start: datetime.date, end: datetime.date) -> Table:
    header = ["date", "kind", "category", "amount", "method", "note", "voided_at", "void_reason"]
    entries = (
        Entry.objects.filter(_in_period(start, end, "date"), organization=org)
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


def build_export(org: Organization, start: datetime.date, end: datetime.date) -> bytes:
    """A zip of CSV files: what this press entered or changed from start to end, nobody else's."""
    archive = io.BytesIO()
    with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as zf:
        for name, table in TABLES.items():
            header, rows = table(org, start, end)
            text = io.StringIO()
            writer = csv.writer(text)
            writer.writerow(header)
            writer.writerows(rows)
            # The byte-order mark makes Excel read Bangla as UTF-8.
            zf.writestr(name, "\ufeff" + text.getvalue())
    return archive.getvalue()


def send_export(org: Organization, start: datetime.date, end: datetime.date) -> None:
    """Email the period's export to the backup address (the caller checks it is confirmed)."""
    if start == end:
        subject = f"{org.name}: daily backup {end:%d/%m/%Y}"
        period, period_bn, filename = f"on {end:%d/%m/%Y}", f"{end:%d/%m/%Y} তারিখে", f"{end}"
    else:
        days = f"{start:%d/%m/%Y} to {end:%d/%m/%Y}"
        subject = f"{org.name}: weekly backup {days}"
        period = f"from {days}"
        period_bn = f"{start:%d/%m/%Y} থেকে {end:%d/%m/%Y} পর্যন্ত"
        filename = f"{start}-to-{end}"
    data = build_export(org, start, end)
    if len(data) > MAX_ATTACHMENT_BYTES:
        EmailMessage(
            subject,
            "This backup is too large to send by email, so it is not attached. "
            "Please contact support to set up another way to receive it.",
            to=[org.backup_email],
        ).send()
        raise ExportTooLarge(f"{len(data)} bytes")
    message = EmailMessage(
        subject,
        f"Attached is what your press entered or changed {period}: memos, payments, "
        "customers, stock, expenses and other income. Open the files in Excel.\n"
        "Each backup email holds only its own period, so keep all of them. It holds your "
        "customers' names and mobile numbers, so do not forward it.\n\n"
        f"সংযুক্ত ফাইলে {period_bn} আপনার প্রেসের নতুন ও বদলানো তথ্য আছে। "
        "প্রতিটি ইমেইলে শুধু সেই সময়ের তথ্য থাকে, তাই সব ইমেইল রেখে দিন। "
        "ফাইলগুলো Excel-এ খুলুন।",
        to=[org.backup_email],
    )
    message.attach(f"backup-{filename}.zip", data, "application/zip")
    message.send()
