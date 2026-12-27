"""A press's data for one day or one week as an Excel file, and the email that carries it.

A copy for the owner to read if the server is ever lost; it is not what the system is
restored from (that is the database backup, deploy/backup.sh). Each email holds only its own
period, so together the emails hold everything without repeating it.
"""

import datetime
import io
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from decimal import Decimal
from enum import Enum

from django.core.mail import EmailMultiAlternatives
from django.db.models import Q
from django.utils import timezone
from django.utils.html import escape
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.worksheet import Worksheet

from core.models import BackupFrequency, Organization, PaymentMethod
from finance import reports
from finance.models import Entry, EntryKind
from inventory.models import StockItem, StockMovement
from invoicing.models import (
    ZERO,
    Customer,
    Invoice,
    InvoiceItem,
    InvoiceStatus,
    Payment,
    signed_amount,
)

# Mail servers refuse large messages, and an attachment grows by a third when encoded.
MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024

# The weekly email goes out on Thursday, the last working day of a Bangladeshi week.
WEEKLY_SEND_DAY = 3  # Monday is 0

XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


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


# ---- Sheets ------------------------------------------------------------------------------


class Kind(Enum):
    """How a column is shown in Excel."""

    TEXT = ("@", 18)
    MONEY = ("#,##0.00", 13)  # totalled under the column
    QUANTITY = ("#,##0.###", 11)
    NUMBER = ("0", 9)
    DATE = ("DD/MM/YYYY", 12)
    DATETIME = ("DD/MM/YYYY HH:MM", 17)

    def __init__(self, number_format: str, width: int):
        self.number_format = number_format
        self.width = width


@dataclass
class Sheet:
    title: str
    columns: list[tuple[str, Kind]]
    rows: Iterable[list]
    # Rows that no longer count (a cancelled memo, a voided entry): greyed, left out of totals.
    left_out: Callable[[list], bool] | None = None


def _local(moment: datetime.datetime | None) -> datetime.datetime | None:
    """Dhaka time without the zone: Excel has no time zones."""
    return timezone.localtime(moment).replace(tzinfo=None) if moment else None


def _memos(org: Organization, start: datetime.date, end: datetime.date) -> Sheet:
    memos = (
        Invoice.objects.with_balance()
        .filter(_in_period(start, end, "date"), organization=org)
        .order_by("memo_no")
    )
    rows = (
        [
            m.memo_no,
            m.date,
            m.customer_name,
            m.customer_mobile,
            m.customer_address,
            m.subtotal,
            m.discount,
            m.total,
            m.paid,  # type: ignore[attr-defined]
            m.due,  # type: ignore[attr-defined]
            m.get_status_display(),
            m.get_order_status_display(),
            m.delivery_date,
            m.payment_due_date,
            m.assigned_to,
            m.get_channel_display(),
            m.note,
            m.cancel_reason,
        ]
        for m in memos.iterator()
    )
    columns = [
        ("Memo no", Kind.NUMBER),
        ("Date", Kind.DATE),
        ("Customer", Kind.TEXT),
        ("Mobile", Kind.TEXT),
        ("Address", Kind.TEXT),
        ("Subtotal", Kind.MONEY),
        ("Discount", Kind.MONEY),
        ("Total", Kind.MONEY),
        ("Paid", Kind.MONEY),
        ("Due", Kind.MONEY),
        ("Status", Kind.TEXT),
        ("Order status", Kind.TEXT),
        ("Delivery date", Kind.DATE),
        ("Payment due date", Kind.DATE),
        ("Assigned to", Kind.TEXT),
        ("Channel", Kind.TEXT),
        ("Note", Kind.TEXT),
        ("Cancel reason", Kind.TEXT),
    ]
    cancelled = InvoiceStatus.CANCELLED.label
    return Sheet("Memos", columns, rows, left_out=lambda row: row[10] == cancelled)


def _memo_items(org: Organization, start: datetime.date, end: datetime.date) -> Sheet:
    memos = Invoice.objects.filter(_in_period(start, end, "date"), organization=org)
    items = (
        InvoiceItem.objects.filter(invoice__in=memos.values("pk"))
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
            "invoice__status",
        )
    )
    columns = [
        ("Memo no", Kind.NUMBER),
        ("Line", Kind.NUMBER),
        ("Section", Kind.TEXT),
        ("Description", Kind.TEXT),
        ("GSM", Kind.TEXT),
        ("Quantity", Kind.QUANTITY),
        ("Rate", Kind.MONEY),
        ("Amount", Kind.MONEY),
        ("Memo status", Kind.TEXT),
    ]
    rows = ([*row[:8], InvoiceStatus(row[8]).label] for row in items.iterator())
    cancelled = InvoiceStatus.CANCELLED.label
    return Sheet("Memo items", columns, rows, left_out=lambda row: row[8] == cancelled)


def _payments(org: Organization, start: datetime.date, end: datetime.date) -> Sheet:
    payments = (
        Payment.objects.filter(_in_period(start, end, "paid_at__date"), organization=org)
        .annotate(signed=signed_amount())
        .order_by("paid_at", "id")
        .values_list(
            "paid_at",
            "invoice__memo_no",
            "kind",
            "signed",
            "method",
            "note",
            "collected_on__memo_no",
            "created_by__username",
        )
    )
    rows = (
        [_local(paid_at), memo_no, kind.title(), signed, PaymentMethod(method).label, *rest]
        for paid_at, memo_no, kind, signed, method, *rest in payments.iterator()
    )
    columns = [
        ("Paid at", Kind.DATETIME),
        ("Memo no", Kind.NUMBER),
        ("Kind", Kind.TEXT),
        ("Amount (refund −)", Kind.MONEY),
        ("Method", Kind.TEXT),
        ("Note", Kind.TEXT),
        ("Taken on memo no", Kind.NUMBER),
        ("Received by", Kind.TEXT),
    ]
    return Sheet("Payments", columns, rows)


def _customers(org: Organization, start: datetime.date, end: datetime.date) -> Sheet:
    customers = (
        Customer.objects.filter(_in_period(start, end), organization=org)
        .order_by("name")
        .values_list("name", "mobile", "address")
    )
    columns = [("Name", Kind.TEXT), ("Mobile", Kind.TEXT), ("Address", Kind.TEXT)]
    return Sheet("Customers", columns, (list(c) for c in customers.iterator()))


def _entries(
    org: Organization, start: datetime.date, end: datetime.date, kind: str, title: str
) -> Sheet:
    entries = (
        Entry.objects.filter(_in_period(start, end, "date"), organization=org, kind=kind)
        .order_by("date", "id")
        .values_list(
            "date", "category__name", "amount", "method", "note", "voided_at", "void_reason"
        )
    )
    rows = (
        [date, category, amount, PaymentMethod(method).label, note, _local(voided), reason]
        for date, category, amount, method, note, voided, reason in entries.iterator()
    )
    columns = [
        ("Date", Kind.DATE),
        ("Category", Kind.TEXT),
        ("Amount", Kind.MONEY),
        ("Method", Kind.TEXT),
        ("Note", Kind.TEXT),
        ("Voided at", Kind.DATETIME),
        ("Void reason", Kind.TEXT),
    ]
    return Sheet(title, columns, rows, left_out=lambda row: row[5] is not None)


def _stock_items(org: Organization, start: datetime.date, end: datetime.date) -> Sheet:
    moved = StockMovement.objects.filter(_in_period(start, end, "date"), organization=org)
    items = (
        StockItem.objects.with_on_hand()
        .filter(_in_period(start, end) | Q(pk__in=moved.values("item_id")), organization=org)
        .order_by("name")
    )
    rows = (
        [i.name, i.unit, i.reorder_level, i.on_hand, "Yes" if i.is_active else "No"]  # type: ignore[attr-defined]
        for i in items.iterator()
    )
    columns = [
        ("Item", Kind.TEXT),
        ("Unit", Kind.TEXT),
        ("Reorder level", Kind.QUANTITY),
        ("On hand now", Kind.QUANTITY),
        ("Active", Kind.TEXT),
    ]
    return Sheet("Stock items", columns, rows)


def _stock_movements(org: Organization, start: datetime.date, end: datetime.date) -> Sheet:
    movements = (
        StockMovement.objects.filter(_in_period(start, end, "date"), organization=org)
        .order_by("date", "id")
        .values_list("date", "item__name", "type", "quantity", "unit_cost", "note")
    )
    rows = (
        [date, item, kind.title(), quantity, unit_cost, note]
        for date, item, kind, quantity, unit_cost, note in movements.iterator()
    )
    columns = [
        ("Date", Kind.DATE),
        ("Item", Kind.TEXT),
        ("Type", Kind.TEXT),
        ("Quantity (out −)", Kind.QUANTITY),
        ("Unit cost", Kind.QUANTITY),
        ("Note", Kind.TEXT),
    ]
    return Sheet("Stock movements", columns, rows)


def _sheets(org: Organization, start: datetime.date, end: datetime.date) -> list[Sheet]:
    return [
        _memos(org, start, end),
        _memo_items(org, start, end),
        _payments(org, start, end),
        _customers(org, start, end),
        _entries(org, start, end, EntryKind.EXPENSE, "Expenses"),
        _entries(org, start, end, EntryKind.INCOME, "Other income"),
        _stock_items(org, start, end),
        _stock_movements(org, start, end),
    ]


# ---- Summary: the same figures as the Reports screen (finance/reports.py) -------------------


def summary(
    org: Organization, start: datetime.date, end: datetime.date
) -> list[tuple[str, str, Decimal | int]]:
    """(English, Bangla, value) lines for the summary sheet and the email body."""
    figures = reports.summary(org, start, end)
    memos = Invoice.objects.filter(
        organization=org, status=InvoiceStatus.ACTIVE, date__range=(start, end)
    ).count()
    lines: list[tuple[str, str, Decimal | int]] = [
        ("Memos issued", "মেমো হয়েছে", memos),
        ("Sales", "বিক্রয়", figures["sales"]),
        ("Collected", "আদায়", figures["collected"]),
    ]
    bangla_methods = {"cash": "ক্যাশ", "bkash": "বিকাশ", "nagad": "নগদ", "bank": "ব্যাংক"}
    for method, amount in figures["collected_by_method"].items():
        lines.append((f"   {PaymentMethod(method).label}", f"   {bangla_methods[method]}", amount))
    lines += [
        ("Other income", "অন্যান্য আয়", figures["other_income"]),
        ("Expenses", "খরচ", figures["expenses"]),
        ("Profit", "লাভ", figures["profit"]),
        ("Net cash", "নিট নগদ", figures["net_cash"]),
        (
            "Customers owe (all memos, now)",
            "গ্রাহকের কাছে বাকি (সব মেমো, এখন)",
            figures["outstanding_due"],
        ),
    ]
    return lines


def _period_text(start: datetime.date, end: datetime.date) -> str:
    if start == end:
        return f"Daily backup: {end:%d/%m/%Y}"
    return f"Weekly backup: {start:%d/%m/%Y} to {end:%d/%m/%Y}"


# ---- Workbook -----------------------------------------------------------------------------

HEADER_FONT = Font(bold=True, color="FFFFFF")
HEADER_FILL = PatternFill("solid", fgColor="1F4E78")
TOTAL_FILL = PatternFill("solid", fgColor="DDEBF7")
LEFT_OUT_FONT = Font(color="999999", strike=True)


def _put(ws: Worksheet, row: int, col: int, value, kind: Kind):
    cell = ws.cell(row=row, column=col, value=value)
    if isinstance(value, str):
        # Typed-in text stays text: Excel must never run a customer name starting with "=".
        cell.data_type = "s"
    cell.number_format = kind.number_format
    return cell


def _write_summary(
    ws: Worksheet, org: Organization, start: datetime.date, end: datetime.date
) -> None:
    ws.title = "Summary"
    ws["A1"] = org.name
    ws["A1"].data_type = "s"
    ws["A1"].font = Font(bold=True, size=16)
    ws["A2"] = _period_text(start, end)
    ws["A2"].font = Font(size=12, color="555555")
    row = 4
    for english, bangla, value in summary(org, start, end):
        ws.cell(row=row, column=1, value=english)
        ws.cell(row=row, column=2, value=bangla)
        cell = ws.cell(row=row, column=3, value=value)
        cell.number_format = (
            Kind.NUMBER.number_format if isinstance(value, int) else Kind.MONEY.number_format
        )
        if english in ("Profit", "Net cash"):
            for col in (1, 2, 3):
                ws.cell(row=row, column=col).font = Font(bold=True)
                ws.cell(row=row, column=col).fill = TOTAL_FILL
        row += 1
    row += 1
    ws.cell(
        row=row,
        column=1,
        value="Each sheet holds what was dated, entered or changed in this period. "
        "Keep every backup email: together they hold all your data.",
    ).font = Font(italic=True, color="555555")
    ws.cell(
        row=row + 1,
        column=1,
        value="প্রতিটি শিটে এই সময়ের নতুন ও বদলানো তথ্য আছে। সব ব্যাকআপ ইমেইল রেখে দিন।",
    ).font = Font(italic=True, color="555555")
    ws.column_dimensions["A"].width = 32
    ws.column_dimensions["B"].width = 34
    ws.column_dimensions["C"].width = 16


def _write_sheet(ws: Worksheet, sheet: Sheet) -> None:
    ws.title = sheet.title
    for col, (title, kind) in enumerate(sheet.columns, start=1):
        cell = ws.cell(row=1, column=col, value=title)
        cell.font, cell.fill = HEADER_FONT, HEADER_FILL
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        ws.column_dimensions[get_column_letter(col)].width = max(kind.width, len(title) + 2)
    totals = {col: ZERO for col, (_, kind) in enumerate(sheet.columns) if kind is Kind.MONEY}
    row_no = 1
    for row_no, values in enumerate(sheet.rows, start=2):
        left_out = bool(sheet.left_out and sheet.left_out(values))
        for col, (value, (_, kind)) in enumerate(zip(values, sheet.columns, strict=True), 1):
            cell = _put(ws, row_no, col, value, kind)
            if left_out:
                cell.font = LEFT_OUT_FONT
        if not left_out:
            for col in totals:
                totals[col] += values[col] or ZERO
    last = row_no
    ws.freeze_panes = "A2"
    ws.row_dimensions[1].height = 30
    if last > 1:
        ws.auto_filter.ref = f"A1:{get_column_letter(len(sheet.columns))}{last}"
    if totals and last > 1:
        total_row = last + 1
        label = "Total" + (" (cancelled/voided not counted)" if sheet.left_out else "")
        first = ws.cell(row=total_row, column=1, value=label)
        first.number_format = Kind.TEXT.number_format
        for col in range(1, len(sheet.columns) + 1):
            ws.cell(row=total_row, column=col).fill = TOTAL_FILL
            ws.cell(row=total_row, column=col).font = Font(bold=True)
        for col, amount in totals.items():
            _put(ws, total_row, col + 1, amount, Kind.MONEY).font = Font(bold=True)
    if last == 1:
        ws.cell(row=2, column=1, value="Nothing in this period").font = Font(
            italic=True, color="999999"
        )


def build_export(org: Organization, start: datetime.date, end: datetime.date) -> bytes:
    """One .xlsx: a summary sheet, then one sheet per kind of record, this press's only."""
    workbook = Workbook()
    _write_summary(workbook.active, org, start, end)
    for sheet in _sheets(org, start, end):
        _write_sheet(workbook.create_sheet(), sheet)
    out = io.BytesIO()
    workbook.save(out)
    return out.getvalue()


# ---- Email --------------------------------------------------------------------------------


def _amount(value: Decimal | int) -> str:
    return str(value) if isinstance(value, int) else f"{value:,.2f}"


def _summary_html(org: Organization, start: datetime.date, end: datetime.date, lines) -> str:
    rows = "".join(
        '<tr style="{style}"><td style="padding:6px 12px">{en}<br>'
        '<span style="color:#777;font-size:12px">{bn}</span></td>'
        '<td style="padding:6px 12px;text-align:right;white-space:nowrap">{value}</td></tr>'.format(
            style="font-weight:bold;background:#DDEBF7"
            if en in ("Profit", "Net cash")
            else "border-bottom:1px solid #eee",
            en=escape(en.strip()),
            bn=escape(bn.strip()),
            value=_amount(value),
        )
        for en, bn, value in lines
    )
    return (
        '<div style="font-family:Arial,sans-serif;max-width:520px;color:#222">'
        f'<h2 style="margin:0 0 4px;color:#1F4E78">{escape(org.name)}</h2>'
        f'<p style="margin:0 0 16px;color:#555">{escape(_period_text(start, end))}</p>'
        '<table style="border-collapse:collapse;width:100%;border:1px solid #ddd">'
        f"{rows}</table>"
        '<p style="color:#555;font-size:13px;margin-top:16px">'
        "The attached Excel file has every memo, payment, customer, expense, other income and "
        "stock change of this period. Keep every backup email: together they hold all your "
        "data. It holds your customers' names and mobile numbers, so do not forward it.<br><br>"
        "সংযুক্ত Excel ফাইলে এই সময়ের সব মেমো, পেমেন্ট, গ্রাহক, খরচ, অন্যান্য আয় ও স্টকের তথ্য "
        "আছে। সব ব্যাকআপ ইমেইল রেখে দিন।</p></div>"
    )


def send_export(org: Organization, start: datetime.date, end: datetime.date) -> None:
    """Email the period's export to the backup address (the caller checks it is confirmed)."""
    if start == end:
        subject = f"{org.name}: daily backup {end:%d/%m/%Y}"
        filename = f"backup-{end}.xlsx"
    else:
        subject = f"{org.name}: weekly backup {start:%d/%m/%Y} to {end:%d/%m/%Y}"
        filename = f"backup-{start}-to-{end}.xlsx"
    data = build_export(org, start, end)
    if len(data) > MAX_ATTACHMENT_BYTES:
        EmailMultiAlternatives(
            subject,
            "This backup is too large to send by email, so it is not attached. "
            "Please contact support to set up another way to receive it.",
            to=[org.backup_email],
        ).send()
        raise ExportTooLarge(f"{len(data)} bytes")
    lines = summary(org, start, end)
    text = "\n".join(
        [org.name, _period_text(start, end), ""]
        + [f"{en.strip()}: {_amount(value)}" for en, _, value in lines]
        + [
            "",
            "The attached Excel file has all of this period's data. Keep every backup "
            "email: together they hold all your data. Do not forward it.",
            "সংযুক্ত Excel ফাইলে এই সময়ের সব তথ্য আছে। সব ব্যাকআপ ইমেইল রেখে দিন।",
        ]
    )
    message = EmailMultiAlternatives(subject, text, to=[org.backup_email])
    message.attach_alternative(_summary_html(org, start, end, lines), "text/html")
    message.attach(filename, data, XLSX)
    message.send()
