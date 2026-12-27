import datetime
import io
from decimal import Decimal

import pytest
import time_machine
from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone
from openpyxl import load_workbook

from core import exports
from core.models import BackupFrequency, DefaultRole
from finance import services as finance
from finance.models import EntryKind
from finance.tests.factories import CategoryFactory
from inventory import services as inventory
from inventory.tests.factories import StockItemFactory
from invoicing import services as invoicing
from invoicing.tests.factories import make_invoice

pytestmark = pytest.mark.django_db

DAY = datetime.date(2026, 12, 1)
THURSDAY = datetime.date(2026, 12, 24)  # exports.WEEKLY_SEND_DAY


def on(day: datetime.date):
    """Noon in Dhaka on that day, with the clock stopped."""
    noon = datetime.datetime.combine(day, datetime.time(12), tzinfo=timezone.get_current_timezone())
    return time_machine.travel(noon, tick=False)


def export_today(org) -> dict[str, list[dict]]:
    today = timezone.localdate()
    return tables(exports.build_export(org, today, today))


def _plain(value):
    """Excel numbers back to Decimal, and dates without a time back to dates."""
    if isinstance(value, bool) or value is None:
        return value
    if isinstance(value, int | float):
        return Decimal(str(value))
    if isinstance(value, datetime.datetime) and value.time() == datetime.time():
        return value.date()
    return value


def tables(data: bytes) -> dict[str, list[dict]]:
    """Each data sheet's rows by column title; the summary is read by `summary_of`."""
    book = load_workbook(io.BytesIO(data))
    result = {}
    for ws in book.worksheets[1:]:
        header, *rows = list(ws.iter_rows(values_only=True))
        result[ws.title] = [
            dict(zip(header, map(_plain, row), strict=True))
            for row in rows
            if not str(row[0]).startswith(("Total", "Nothing in this period"))
        ]
    return result


def summary_of(data: bytes) -> dict[str, Decimal]:
    ws = load_workbook(io.BytesIO(data))["Summary"]
    return {
        row[0].strip(): _plain(row[2])
        for row in ws.iter_rows(min_row=4, values_only=True)
        if row[2] is not None
    }


SHEETS = [
    "Memos",
    "Memo items",
    "Payments",
    "Customers",
    "Expenses",
    "Other income",
    "Stock items",
    "Stock movements",
]


def confirm_backup_email(org, email="owner@example.com"):
    org.backup_email, org.backup_email_confirmed = email, True
    org.save()


@on(DAY)
def test_export_holds_every_kind_of_record_with_exact_money(org, owner):
    memo = make_invoice(org, owner, total="700.00", advance="200", date=DAY)
    invoicing.add_payment(org, owner, memo.pk, amount=Decimal("100.50"), method="bkash")
    rent = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")
    finance.record_entry(
        org,
        owner,
        kind=EntryKind.EXPENSE,
        category_id=rent.id,
        amount=Decimal("1500"),
        method="cash",
        date=DAY,
    )
    paper = StockItemFactory(organization=org, name="Offset paper")
    inventory.record_stock_in(org, owner, paper.id, quantity=Decimal("10.5"), date=DAY)
    inventory.record_stock_out(org, owner, paper.id, quantity=Decimal("4"), date=DAY)

    data = export_today(org)

    assert list(data) == SHEETS
    (row,) = data["Memos"]
    assert (row["Memo no"], row["Date"], row["Customer"]) == (1, DAY, "Rahim")
    assert (row["Total"], row["Paid"], row["Due"]) == (
        Decimal("700.00"),
        Decimal("300.50"),
        Decimal("399.50"),
    )
    # Written as text so Excel keeps the leading zero.
    assert row["Mobile"] == "01712345678"
    assert [(i["Description"], i["Amount"]) for i in data["Memo items"]] == [
        ("Visiting card", Decimal("700.00"))
    ]
    assert [(p["Memo no"], p["Amount (refund −)"], p["Method"]) for p in data["Payments"]] == [
        (1, Decimal("200.00"), "Cash"),
        (1, Decimal("100.50"), "bKash"),
    ]
    assert [(c["Mobile"], c["Name"]) for c in data["Customers"]] == [("01712345678", "Rahim")]
    assert [(i["Item"], i["On hand now"]) for i in data["Stock items"]] == [
        ("Offset paper", Decimal("6.5"))
    ]
    assert [m["Quantity (out −)"] for m in data["Stock movements"]] == [
        Decimal("10.5"),
        Decimal("-4"),
    ]
    assert [(e["Category"], e["Amount"]) for e in data["Expenses"]] == [
        ("Rent", Decimal("1500.00"))
    ]
    assert data["Other income"] == []


def test_export_never_holds_another_press_data(org, owner, other_org, make_user):
    other_owner = make_user(DefaultRole.OWNER, organization=other_org)
    make_invoice(other_org, other_owner, name="Karim", mobile="01898765432")
    StockItemFactory(organization=other_org, name="Their ink")

    data = export_today(org)

    assert all(rows == [] for rows in data.values())
    theirs = export_today(other_org)
    assert [row["Customer"] for row in theirs["Memos"]] == ["Karim"]


def test_text_that_excel_would_run_as_a_formula_stays_text(org, owner):
    make_invoice(org, owner, name="=HYPERLINK(1)")
    today = timezone.localdate()
    ws = load_workbook(io.BytesIO(exports.build_export(org, today, today)))["Memos"]
    assert (ws["C2"].value, ws["C2"].data_type) == ("=HYPERLINK(1)", "s")


@on(DAY)
def test_summary_and_totals_match_the_reports_and_leave_out_cancelled_memos(org, owner):
    make_invoice(org, owner, total="700.00", advance="200")
    # Another customer: an advance from the same customer would pay the older memo first.
    cancelled = make_invoice(org, owner, total="300.00", advance="100", mobile="01898765432")
    invoicing.cancel_invoice(org, owner, cancelled.pk, reason="Wrong order")
    rent = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")
    finance.record_entry(
        org,
        owner,
        kind=EntryKind.EXPENSE,
        category_id=rent.id,
        amount=Decimal("150"),
        method="cash",
        date=DAY,
    )

    data = exports.build_export(org, DAY, DAY)

    assert summary_of(data) == {
        "Memos issued": 1,
        "Sales": Decimal("700"),
        "Collected": Decimal("200"),  # 200 + 100 paid, 100 refunded
        "Cash": Decimal("200"),
        "Other income": Decimal("0"),
        "Expenses": Decimal("150"),
        "Profit": Decimal("550"),
        "Net cash": Decimal("50"),
        "Customers owe (all memos, now)": Decimal("500"),
    }
    memos = load_workbook(io.BytesIO(data))["Memos"]
    total_row = [c.value for c in memos[4]]
    assert total_row[0].startswith("Total")
    assert Decimal(str(total_row[7])) == Decimal("700")  # the cancelled 300 is not counted
    assert memos["A3"].font.strike is True


def test_daily_command_mails_each_confirmed_press_only_its_own_data(
    org, owner, other_org, make_user
):
    other_owner = make_user(DefaultRole.OWNER, organization=other_org)
    make_invoice(org, owner, name="Rahim")
    make_invoice(other_org, other_owner, name="Karim", mobile="01898765432")
    confirm_backup_email(org, "one@example.com")
    confirm_backup_email(other_org, "two@example.com")

    call_command("send_daily_exports")

    names_by_address = {}
    for message in mail.outbox:
        (name, content, mimetype) = message.attachments[0]
        assert (name.endswith(".xlsx"), mimetype) == (True, exports.XLSX)
        assert "Sales" in message.body
        (html, kind) = message.alternatives[0]
        assert kind == "text/html" and "Net cash" in html
        names_by_address[message.to[0]] = [row["Customer"] for row in tables(content)["Memos"]]
    assert names_by_address == {"one@example.com": ["Rahim"], "two@example.com": ["Karim"]}


def test_daily_command_skips_unconfirmed_and_inactive_presses(org, other_org):
    org.backup_email = "waiting@example.com"  # code not typed in yet
    org.save()
    confirm_backup_email(other_org)
    other_org.is_active = False
    other_org.save()

    call_command("send_daily_exports")

    assert mail.outbox == []


def test_daily_command_skips_a_press_that_switched_the_email_off(org, other_org):
    confirm_backup_email(org, "off@example.com")
    org.backup_email_enabled = False
    org.save()
    confirm_backup_email(other_org, "on@example.com")

    call_command("send_daily_exports")

    assert [m.to for m in mail.outbox] == [["on@example.com"]]


def test_one_press_failing_does_not_stop_the_others(org, other_org, monkeypatch):
    confirm_backup_email(org, "one@example.com")
    confirm_backup_email(other_org, "two@example.com")
    build = exports.build_export

    def failing_for_first(press, start, end):
        if press.pk == org.pk:
            raise RuntimeError("boom")
        return build(press, start, end)

    monkeypatch.setattr(exports, "build_export", failing_for_first)

    with pytest.raises(CommandError):
        call_command("send_daily_exports")

    assert [m.to for m in mail.outbox] == [["two@example.com"]]


def test_export_too_large_to_email_is_reported_without_the_attachment(org, monkeypatch):
    confirm_backup_email(org)
    monkeypatch.setattr(exports, "MAX_ATTACHMENT_BYTES", 10)

    with pytest.raises(exports.ExportTooLarge):
        exports.send_export(org, DAY, DAY)

    (notice,) = mail.outbox
    assert notice.attachments == []
    assert "too large" in notice.body


def test_daily_export_holds_only_that_days_work(org, owner):
    rent = CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")
    paper = StockItemFactory(organization=org, name="Offset paper")
    with on(DAY):
        first = make_invoice(org, owner, name="Rahim", total="700.00", advance="200")
        finance.record_entry(
            org,
            owner,
            kind=EntryKind.EXPENSE,
            category_id=rent.id,
            amount=Decimal("1500"),
            method="cash",
            date=DAY,
        )
        inventory.record_stock_in(org, owner, paper.id, quantity=Decimal("10"), date=DAY)
    next_day = DAY + datetime.timedelta(days=1)
    with on(next_day):
        invoicing.add_payment(org, owner, first.pk, amount=Decimal("100"), method="cash")
        make_invoice(org, owner, name="Karim", mobile="01898765432")

    day_one = tables(exports.build_export(org, DAY, DAY))
    day_two = tables(exports.build_export(org, next_day, next_day))

    assert [m["Customer"] for m in day_one["Memos"]] == ["Rahim"]
    assert [p["Amount (refund −)"] for p in day_one["Payments"]] == [Decimal("200")]
    assert [e["Amount"] for e in day_one["Expenses"]] == [Decimal("1500")]
    assert [m["Quantity (out −)"] for m in day_one["Stock movements"]] == [Decimal("10")]
    # The next day holds the new memo and the payment taken on the old one, nothing repeated.
    assert [m["Customer"] for m in day_two["Memos"]] == ["Karim"]
    assert [(p["Memo no"], p["Amount (refund −)"]) for p in day_two["Payments"]] == [
        (1, Decimal("100"))
    ]
    assert [c["Name"] for c in day_two["Customers"]] == ["Karim"]
    assert day_two["Expenses"] == []
    assert day_two["Stock movements"] == []
    assert day_two["Stock items"] == []


def test_memo_cancelled_today_is_in_todays_export_with_its_refund(org, owner):
    with on(DAY):
        memo = make_invoice(org, owner, total="500.00", advance="500")
    later = DAY + datetime.timedelta(days=5)
    with on(later):
        invoicing.cancel_invoice(org, owner, memo.pk, reason="Customer changed mind")

    data = tables(exports.build_export(org, later, later))

    (row,) = data["Memos"]
    assert (row["Date"], row["Status"]) == (DAY, "Cancelled")
    assert [(p["Kind"], p["Amount (refund −)"]) for p in data["Payments"]] == [
        ("Refund", Decimal("-500"))
    ]


def test_weekly_export_holds_the_seven_days_up_to_the_sending_day(org, owner):
    for day, name in [(17, "Too early"), (18, "First day"), (24, "Last day")]:
        with on(datetime.date(2026, 12, day)):
            make_invoice(org, owner, name=name)

    start, end = exports.backup_period(BackupFrequency.WEEKLY, THURSDAY)
    data = tables(exports.build_export(org, start, end))

    assert (start, end) == (datetime.date(2026, 12, 18), THURSDAY)
    assert [m["Customer"] for m in data["Memos"]] == ["First day", "Last day"]


def test_backup_period_for_each_frequency():
    wednesday = THURSDAY - datetime.timedelta(days=1)
    assert exports.backup_period(BackupFrequency.DAILY, wednesday) == (wednesday, wednesday)
    assert exports.backup_period(BackupFrequency.WEEKLY, wednesday) is None
    assert exports.backup_period(BackupFrequency.WEEKLY, THURSDAY) == (
        datetime.date(2026, 12, 18),
        THURSDAY,
    )


@pytest.mark.parametrize(
    ("day", "expected"),
    [
        (THURSDAY - datetime.timedelta(days=1), ["Daily Press: daily backup 23/12/2026"]),
        (
            THURSDAY,
            [
                "Daily Press: daily backup 24/12/2026",
                "Weekly Press: weekly backup 18/12/2026 to 24/12/2026",
            ],
        ),
    ],
)
def test_command_sends_weekly_presses_only_on_the_weekly_day(org, other_org, day, expected):
    org.name, org.backup_email_frequency = "Daily Press", BackupFrequency.DAILY
    other_org.name, other_org.backup_email_frequency = "Weekly Press", BackupFrequency.WEEKLY
    confirm_backup_email(org, "daily@example.com")
    confirm_backup_email(other_org, "weekly@example.com")

    with on(day):
        call_command("send_daily_exports")

    assert sorted(m.subject for m in mail.outbox) == expected
