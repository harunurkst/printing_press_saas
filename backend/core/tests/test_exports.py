import csv
import datetime
import io
import zipfile
from decimal import Decimal

import pytest
import time_machine
from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError
from django.utils import timezone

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


def tables(data: bytes) -> dict[str, list[dict]]:
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        return {
            name: list(csv.DictReader(io.StringIO(zf.read(name).decode("utf-8-sig"))))
            for name in zf.namelist()
        }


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

    assert set(data) == set(exports.TABLES)
    (row,) = data["memos.csv"]
    assert (row["memo_no"], row["date"], row["customer_name"]) == ("1", "2026-12-01", "Rahim")
    assert (row["total"], row["paid"], row["due"]) == ("700.00", "300.50", "399.50")
    # Written as text so Excel keeps the leading zero.
    assert row["customer_mobile"] == '="01712345678"'
    assert [(i["description"], i["amount"]) for i in data["memo_items.csv"]] == [
        ("Visiting card", "700.00")
    ]
    assert [(p["memo_no"], p["amount"], p["method"]) for p in data["payments.csv"]] == [
        ("1", "200.00", "cash"),
        ("1", "100.50", "bkash"),
    ]
    assert [(c["mobile"], c["name"]) for c in data["customers.csv"]] == [
        ('="01712345678"', "Rahim")
    ]
    assert [(i["name"], i["on_hand"]) for i in data["stock_items.csv"]] == [
        ("Offset paper", "6.500")
    ]
    assert [m["quantity"] for m in data["stock_movements.csv"]] == ["10.500", "-4.000"]
    assert [(e["category"], e["amount"]) for e in data["expenses_and_income.csv"]] == [
        ("Rent", "1500.00")
    ]


def test_export_never_holds_another_press_data(org, owner, other_org, make_user):
    other_owner = make_user(DefaultRole.OWNER, organization=other_org)
    make_invoice(other_org, other_owner, name="Karim", mobile="01898765432")
    StockItemFactory(organization=other_org, name="Their ink")

    data = export_today(org)

    assert all(rows == [] for rows in data.values())
    theirs = export_today(other_org)
    assert [row["customer_name"] for row in theirs["memos.csv"]] == ["Karim"]


def test_text_that_excel_would_run_as_a_formula_is_defused(org, owner):
    make_invoice(org, owner, name="=HYPERLINK(1)")
    (row,) = export_today(org)["memos.csv"]
    assert row["customer_name"] == "'=HYPERLINK(1)"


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
        assert (name.endswith(".zip"), mimetype) == (True, "application/zip")
        names_by_address[message.to[0]] = [
            row["customer_name"] for row in tables(content)["memos.csv"]
        ]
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

    assert [m["customer_name"] for m in day_one["memos.csv"]] == ["Rahim"]
    assert [p["amount"] for p in day_one["payments.csv"]] == ["200.00"]
    assert [e["amount"] for e in day_one["expenses_and_income.csv"]] == ["1500.00"]
    assert [m["quantity"] for m in day_one["stock_movements.csv"]] == ["10.000"]
    # The next day holds the new memo and the payment taken on the old one, nothing repeated.
    assert [m["customer_name"] for m in day_two["memos.csv"]] == ["Karim"]
    assert [(p["memo_no"], p["amount"]) for p in day_two["payments.csv"]] == [("1", "100.00")]
    assert [c["name"] for c in day_two["customers.csv"]] == ["Karim"]
    assert day_two["expenses_and_income.csv"] == []
    assert day_two["stock_movements.csv"] == []
    assert day_two["stock_items.csv"] == []


def test_memo_cancelled_today_is_in_todays_export_with_its_refund(org, owner):
    with on(DAY):
        memo = make_invoice(org, owner, total="500.00", advance="500")
    later = DAY + datetime.timedelta(days=5)
    with on(later):
        invoicing.cancel_invoice(org, owner, memo.pk, reason="Customer changed mind")

    data = tables(exports.build_export(org, later, later))

    (row,) = data["memos.csv"]
    assert (row["date"], row["status"]) == ("2026-12-01", "cancelled")
    assert [(p["kind"], p["amount"]) for p in data["payments.csv"]] == [("refund", "500.00")]


def test_weekly_export_holds_the_seven_days_up_to_the_sending_day(org, owner):
    for day, name in [(17, "Too early"), (18, "First day"), (24, "Last day")]:
        with on(datetime.date(2026, 12, day)):
            make_invoice(org, owner, name=name)

    start, end = exports.backup_period(BackupFrequency.WEEKLY, THURSDAY)
    data = tables(exports.build_export(org, start, end))

    assert (start, end) == (datetime.date(2026, 12, 18), THURSDAY)
    assert [m["customer_name"] for m in data["memos.csv"]] == ["First day", "Last day"]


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
