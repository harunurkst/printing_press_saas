"""Memo numbers and payments must stay correct when two counters save at the same moment."""

import threading
from decimal import Decimal

import pytest
from django.db import connection

from core.exceptions import BusinessError
from invoicing import services
from invoicing.models import Invoice
from invoicing.tests.factories import SectionFactory, make_invoice

pytestmark = pytest.mark.django_db(transaction=True)


def run_concurrently(target, n):
    barrier = threading.Barrier(n)
    errors: list[Exception] = []

    def worker(i):
        try:
            barrier.wait()
            target(i)
        except Exception as exc:  # collected and asserted by the caller
            errors.append(exc)
        finally:
            connection.close()

    threads = [threading.Thread(target=worker, args=(i,)) for i in range(n)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return errors


def test_concurrent_invoices_get_unique_gapless_memo_numbers(org, owner):
    section = SectionFactory(organization=org)
    n = 8
    errors = run_concurrently(
        lambda i: make_invoice(org, owner, mobile=f"0171234567{i}", section=section), n
    )
    assert errors == []
    numbers = sorted(Invoice.objects.filter(organization=org).values_list("memo_no", flat=True))
    assert numbers == list(range(1, n + 1))


def test_concurrent_payments_cannot_overpay(org, owner):
    inv = make_invoice(org, owner, total="100")
    errors = run_concurrently(
        lambda i: services.add_payment(org, owner, inv.id, amount=Decimal("60"), method="cash"), 4
    )
    assert len(errors) == 3 and all(isinstance(e, BusinessError) for e in errors)
    assert services.customer_due(inv.customer) == Decimal("40")


def test_concurrent_payments_cannot_collect_an_old_due_twice(org, owner):
    old = make_invoice(org, owner, total="100")
    memos = [old, make_invoice(org, owner, total="50"), make_invoice(org, owner, total="50")]
    # Paying either newer memo collects the old due first; pay both of them and the old one.
    errors = run_concurrently(
        lambda i: services.add_payment(
            org, owner, memos[i].id, amount=Decimal("100"), method="cash"
        ),
        3,
    )
    assert all(isinstance(e, BusinessError) for e in errors)
    paid_on_old = Invoice.objects.with_balance().get(pk=old.pk).paid
    assert paid_on_old == Decimal("100")
    assert services.customer_due(old.customer) >= 0
