"""What everyone did, newest first: the owner's end-of-day review (docs/PLAN.md §3).

Nothing is stored for it. Every action already leaves a row that says who did it and when
(memo, memo change, payment, expense or income, void, stock movement), so the feed is read
from those rows. It cannot miss an action or disagree with the records, and it covers days
from before it was built.

The rows are merged in the database (UNION of `source, ref, at, user`), so paging and the
total count stay in SQL; the details of one page are then read source by source.
"""

from datetime import date as Date

from django.db.models import CharField, F, Q, QuerySet, Value
from django.utils import timezone

from core.models import Organization, User
from finance.models import Entry
from inventory.models import StockMovement
from invoicing.models import Invoice, InvoiceChange, InvoiceStatus, Payment, PaymentKind


class Kind:
    MEMO_CREATED = "memo_created"
    MEMO_CHANGED = "memo_changed"
    MEMO_CANCELLED = "memo_cancelled"
    PAYMENT = PaymentKind.PAYMENT.value
    REFUND = PaymentKind.REFUND.value
    EXPENSE = "expense"
    INCOME = "income"
    ENTRY_VOIDED = "entry_voided"
    STOCK = "stock"


KINDS = (
    Kind.MEMO_CREATED,
    Kind.MEMO_CHANGED,
    Kind.MEMO_CANCELLED,
    Kind.PAYMENT,
    Kind.REFUND,
    Kind.EXPENSE,
    Kind.INCOME,
    Kind.ENTRY_VOIDED,
    Kind.STOCK,
)

_CANCELLED = Q(changes__contains=[{"field": "status", "new": InvoiceStatus.CANCELLED}])


def _sources(
    org: Organization, kind: str | None, memo_no: int | None
) -> list[tuple[str, QuerySet, str, str]]:
    """(source, queryset, time field, user field) for each kind of row asked for."""

    def wanted(*kinds: str) -> bool:
        return kind is None or kind in kinds

    sources: list[tuple[str, QuerySet, str, str]] = []
    if wanted(Kind.MEMO_CREATED):
        memos = Invoice.objects.filter(organization=org)
        if memo_no is not None:
            memos = memos.filter(memo_no=memo_no)
        sources.append(("memo", memos, "created_at", "created_by"))
    if wanted(Kind.MEMO_CHANGED, Kind.MEMO_CANCELLED):
        changes = InvoiceChange.objects.filter(organization=org)
        if kind == Kind.MEMO_CHANGED:
            changes = changes.exclude(_CANCELLED)
        elif kind == Kind.MEMO_CANCELLED:
            changes = changes.filter(_CANCELLED)
        if memo_no is not None:
            changes = changes.filter(invoice__memo_no=memo_no)
        sources.append(("change", changes, "created_at", "created_by"))
    if wanted(Kind.PAYMENT, Kind.REFUND):
        payments = Payment.objects.filter(organization=org)
        if kind is not None:
            payments = payments.filter(kind=kind)
        if memo_no is not None:
            # Money taken on this memo that paid off an older one belongs to both memos.
            payments = payments.filter(
                Q(invoice__memo_no=memo_no) | Q(collected_on__memo_no=memo_no)
            )
        sources.append(("payment", payments, "created_at", "created_by"))
    if memo_no is not None:
        return sources  # the rest has nothing to do with a memo
    if wanted(Kind.EXPENSE, Kind.INCOME):
        entries = Entry.objects.filter(organization=org)
        if kind is not None:
            entries = entries.filter(kind=kind)
        sources.append(("entry", entries, "created_at", "created_by"))
    if wanted(Kind.ENTRY_VOIDED):
        voids = Entry.objects.filter(organization=org, voided_at__isnull=False)
        sources.append(("void", voids, "voided_at", "voided_by"))
    if wanted(Kind.STOCK):
        sources.append(
            ("stock", StockMovement.objects.filter(organization=org), "created_at", "created_by")
        )
    return sources


def feed(
    org: Organization,
    *,
    date_from: Date,
    date_to: Date,
    user_id: int | None = None,
    kind: str | None = None,
    memo_no: int | None = None,
) -> QuerySet:
    """Keys of the matching rows, newest first: dicts of `source, ref, at, user`.

    Dates are days in Asia/Dhaka (the active time zone). Pass a page of it to `details()`.
    """
    keys = []
    for source, qs, at, user in _sources(org, kind, memo_no):
        qs = qs.filter(**{f"{at}__date__gte": date_from, f"{at}__date__lte": date_to})
        if user_id is not None:
            qs = qs.filter(**{user: user_id})
        keys.append(
            qs.order_by().values(
                source=Value(source, output_field=CharField()),
                ref=F("pk"),
                at=F(at),
                user=F(user),
            )
        )
    if not keys:
        return Invoice.objects.none().values("pk")
    return keys[0].union(*keys[1:], all=True).order_by("-at", "-ref", "source")


def _memo(invoice: Invoice | None) -> dict | None:
    return None if invoice is None else {"id": invoice.pk, "memo_no": invoice.memo_no}


def _money(amount) -> str:
    return f"{amount:.2f}"


def _row(source: str, obj) -> dict:
    """What one activity says, besides who and when."""
    if source == "memo":
        return {
            "kind": Kind.MEMO_CREATED,
            "memo": _memo(obj),
            "customer_name": obj.customer_name,
            "amount": _money(obj.total),
        }
    if source == "change":
        cancelled = any(
            c["field"] == "status" and c["new"] == InvoiceStatus.CANCELLED for c in obj.changes
        )
        return {
            "kind": Kind.MEMO_CANCELLED if cancelled else Kind.MEMO_CHANGED,
            "memo": _memo(obj.invoice),
            "customer_name": obj.invoice.customer_name,
            "changes": obj.changes,
        }
    if source == "payment":
        return {
            "kind": obj.kind,
            "memo": _memo(obj.invoice),
            "collected_on": _memo(obj.collected_on),
            "customer_name": obj.invoice.customer_name,
            "amount": _money(obj.amount),
            "method": obj.method,
            "note": obj.note,
        }
    if source in ("entry", "void"):
        return {
            "kind": obj.kind if source == "entry" else Kind.ENTRY_VOIDED,
            "entry_kind": obj.kind,
            "description": obj.category.name,
            "amount": _money(obj.amount),
            "method": obj.method,
            "note": obj.note if source == "entry" else obj.void_reason,
        }
    return {
        "kind": Kind.STOCK,
        "stock_type": obj.type,
        "description": obj.item.name,
        "quantity": f"{obj.quantity:.3f}",
        "unit": obj.item.unit,
        "note": obj.note,
    }


_DETAILS = {
    "memo": Invoice.objects.all(),
    "change": InvoiceChange.objects.select_related("invoice"),
    "payment": Payment.objects.select_related("invoice", "collected_on"),
    "entry": Entry.objects.select_related("category"),
    "void": Entry.objects.select_related("category"),
    "stock": StockMovement.objects.select_related("item"),
}


def details(keys: list[dict]) -> list[dict]:
    """The full rows for one page of `feed()`, in the same order. One query per source."""
    by_source: dict[str, list[int]] = {}
    for key in keys:
        by_source.setdefault(key["source"], []).append(key["ref"])
    objects = {
        (source, obj.pk): obj
        for source, refs in by_source.items()
        for obj in _DETAILS[source].filter(pk__in=refs)
    }
    users = dict(
        User.objects.filter(pk__in={k["user"] for k in keys}).values_list("pk", "username")
    )
    empty = {
        "memo": None,
        "collected_on": None,
        "customer_name": "",
        "amount": None,
        "method": "",
        "description": "",
        "note": "",
        "changes": None,
        "entry_kind": None,
        "stock_type": None,
        "quantity": None,
        "unit": "",
    }
    return [
        {
            "id": f"{key['source']}-{key['ref']}",
            "at": timezone.localtime(key["at"]).isoformat(),
            "user": users.get(key["user"]),
            **empty,
            **_row(key["source"], objects[key["source"], key["ref"]]),
        }
        for key in keys
    ]
