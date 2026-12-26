import csv
import datetime
import io
import zipfile
from decimal import Decimal

import pytest
from django.core import mail
from django.core.management import call_command
from django.core.management.base import CommandError

from core import exports
from core.models import DefaultRole
from finance import services as finance
from finance.models import EntryKind
from finance.tests.factories import CategoryFactory
from inventory import services as inventory
from inventory.tests.factories import StockItemFactory
from invoicing import services as invoicing
from invoicing.tests.factories import make_invoice

pytestmark = pytest.mark.django_db

DAY = datetime.date(2026, 12, 1)


def tables(data: bytes) -> dict[str, list[dict]]:
    with zipfile.ZipFile(io.BytesIO(data)) as zf:
        return {
            name: list(csv.DictReader(io.StringIO(zf.read(name).decode("utf-8-sig"))))
            for name in zf.namelist()
        }


def confirm_backup_email(org, email="owner@example.com"):
    org.backup_email, org.backup_email_confirmed = email, True
    org.save()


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

    data = tables(exports.build_export(org))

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

    data = tables(exports.build_export(org))

    assert all(rows == [] for rows in data.values())
    theirs = tables(exports.build_export(other_org))
    assert [row["customer_name"] for row in theirs["memos.csv"]] == ["Karim"]


def test_text_that_excel_would_run_as_a_formula_is_defused(org, owner):
    make_invoice(org, owner, name="=HYPERLINK(1)")
    (row,) = tables(exports.build_export(org))["memos.csv"]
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

    def failing_for_first(press):
        if press.pk == org.pk:
            raise RuntimeError("boom")
        return build(press)

    monkeypatch.setattr(exports, "build_export", failing_for_first)

    with pytest.raises(CommandError):
        call_command("send_daily_exports")

    assert [m.to for m in mail.outbox] == [["two@example.com"]]


def test_export_too_large_to_email_is_reported_without_the_attachment(org, monkeypatch):
    confirm_backup_email(org)
    monkeypatch.setattr(exports, "MAX_ATTACHMENT_BYTES", 10)

    with pytest.raises(exports.ExportTooLarge):
        exports.send_daily_export(org)

    (notice,) = mail.outbox
    assert notice.attachments == []
    assert "too large" in notice.body
