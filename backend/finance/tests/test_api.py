import datetime
from decimal import Decimal

import pytest
import time_machine

from core.models import DefaultRole
from finance import services
from finance.models import Entry, EntryKind
from finance.tests.factories import CategoryFactory

pytestmark = pytest.mark.django_db

EXPENSES = "/api/v1/expenses/"
INCOMES = "/api/v1/incomes/"
CATEGORIES = "/api/v1/finance-categories/"


@pytest.fixture
def rent(org):
    return CategoryFactory(organization=org, kind=EntryKind.EXPENSE, name="Rent")


@pytest.fixture
def scrap(org):
    return CategoryFactory(organization=org, kind=EntryKind.INCOME, name="Scrap sale")


def entry(org, user, category, amount="100"):
    return services.record_entry(
        org,
        user,
        kind=category.kind,
        category_id=category.id,
        amount=Decimal(amount),
        method="cash",
    )


# --- expenses / incomes -------------------------------------------------------------------


def test_record_expense(api, owner, rent):
    resp = api(owner).post(
        EXPENSES,
        {"category": rent.id, "amount": "1500.00", "method": "cash", "note": "Dec rent"},
        format="json",
    )
    assert resp.status_code == 201, resp.data
    assert resp.data["amount"] == "1500.00"
    assert resp.data["category"] == {"id": rent.id, "name": "Rent"}
    assert resp.data["is_void"] is False
    assert Entry.objects.get().kind == EntryKind.EXPENSE


def test_kind_comes_from_endpoint_not_client(api, owner, rent):
    resp = api(owner).post(
        EXPENSES,
        {"category": rent.id, "amount": "10", "method": "cash", "kind": "income"},
        format="json",
    )
    assert resp.status_code == 201
    assert Entry.objects.get().kind == EntryKind.EXPENSE


def test_income_endpoint_rejects_expense_category(api, owner, rent):
    resp = api(owner).post(
        INCOMES, {"category": rent.id, "amount": "10", "method": "cash"}, format="json"
    )
    assert resp.status_code == 400
    assert "category" in resp.data


def test_expense_and_income_lists_are_separate(api, owner, org, rent, scrap):
    e = entry(org, owner, rent)
    i = entry(org, owner, scrap)
    client = api(owner)
    assert [r["id"] for r in client.get(EXPENSES).data["results"]] == [e.id]
    assert [r["id"] for r in client.get(INCOMES).data["results"]] == [i.id]
    assert client.get(f"{EXPENSES}{i.id}/").status_code == 404


def test_list_filters(api, owner, org, rent):
    other = CategoryFactory(organization=org, name="Transport")
    with time_machine.travel(datetime.datetime(2026, 12, 1, 6, tzinfo=datetime.UTC), tick=False):
        old = entry(org, owner, rent)
    new = entry(org, owner, other)
    voided = entry(org, owner, rent)
    services.void_entry(org, owner, voided.id, reason="dup")
    client = api(owner)

    ids = lambda params: [r["id"] for r in client.get(EXPENSES, params).data["results"]]  # noqa: E731
    assert set(ids({})) == {old.id, new.id, voided.id}  # voided entries stay visible
    assert ids({"is_void": "false", "category": rent.id}) == [old.id]
    assert ids({"date_to": "2026-12-01"}) == [old.id]
    assert set(ids({"date_from": "2026-12-02"})) == {new.id, voided.id}


@pytest.mark.parametrize(
    "payload,field",
    [
        ({"amount": "0", "method": "cash"}, "amount"),
        ({"amount": "-5", "method": "cash"}, "amount"),
        ({"amount": "1.005", "method": "cash"}, "amount"),
        ({"amount": "10", "method": "paypal"}, "method"),
        ({"amount": "10", "method": "cash", "date": "2999-01-01"}, "date"),
    ],
)
def test_record_validation(api, owner, rent, payload, field):
    resp = api(owner).post(EXPENSES, {"category": rent.id, **payload}, format="json")
    assert resp.status_code == 400
    assert field in resp.data
    assert not Entry.objects.exists()


def test_void(api, owner, org, rent):
    e = entry(org, owner, rent)
    resp = api(owner).post(f"{EXPENSES}{e.id}/void/", {"reason": "Wrong amount"}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["is_void"] is True and resp.data["void_reason"] == "Wrong amount"
    assert resp.data["voided_by"] == owner.username


def test_entries_cannot_be_edited_or_deleted(api, owner, org, rent):
    e = entry(org, owner, rent)
    client = api(owner)
    assert client.patch(f"{EXPENSES}{e.id}/", {"amount": "1"}, format="json").status_code == 405
    assert client.delete(f"{EXPENSES}{e.id}/").status_code == 405


@pytest.mark.parametrize(
    "role,can_view,can_record,can_void,can_report",
    [
        (DefaultRole.MANAGER, True, True, True, True),
        (DefaultRole.ACCOUNTANT, True, True, False, True),
        (DefaultRole.STAFF, False, False, False, False),
        (DefaultRole.STOREKEEPER, False, False, False, False),
    ],
)
def test_finance_role_matrix(
    api, make_user, owner, org, rent, role, can_view, can_record, can_void, can_report
):
    client = api(make_user(role))
    e = entry(org, owner, rent)

    def expect(resp, allowed, ok):
        assert resp.status_code == (ok if allowed else 403), (role, resp.status_code)

    expect(client.get(EXPENSES), can_view, 200)
    expect(
        client.post(
            EXPENSES, {"category": rent.id, "amount": "1", "method": "cash"}, format="json"
        ),
        can_record,
        201,
    )
    expect(client.post(f"{EXPENSES}{e.id}/void/", {"reason": "x"}, format="json"), can_void, 200)
    expect(client.get("/api/v1/reports/summary/"), can_report, 200)


def test_other_tenant_entries_are_404(api, owner, other_org, make_user):
    stranger = make_user(organization=other_org)
    foreign_cat = CategoryFactory(organization=other_org)
    foreign = entry(other_org, stranger, foreign_cat)
    client = api(owner)
    assert client.get(f"{EXPENSES}{foreign.id}/").status_code == 404
    assert (
        client.post(f"{EXPENSES}{foreign.id}/void/", {"reason": "x"}, format="json").status_code
        == 404
    )
    assert client.get(EXPENSES).data["count"] == 0
    resp = client.post(
        EXPENSES, {"category": foreign_cat.id, "amount": "1", "method": "cash"}, format="json"
    )
    assert resp.status_code == 400
    assert client.get(f"{CATEGORIES}{foreign_cat.id}/").status_code == 404
    foreign.refresh_from_db()
    assert foreign.voided_at is None


# --- categories -----------------------------------------------------------------------------


def test_manager_manages_categories(api, make_user):
    client = api(make_user(DefaultRole.MANAGER))
    resp = client.post(CATEGORIES, {"kind": "expense", "name": "Ink"}, format="json")
    assert resp.status_code == 201, resp.data
    cid = resp.data["id"]
    # same name allowed for the other kind, not for the same kind
    assert (
        client.post(CATEGORIES, {"kind": "income", "name": "Ink"}, format="json").status_code == 201
    )
    assert (
        client.post(CATEGORIES, {"kind": "expense", "name": "ink"}, format="json").status_code
        == 400
    )
    # kind is fixed after creation
    resp = client.patch(
        f"{CATEGORIES}{cid}/", {"kind": "income", "name": "Ink & toner"}, format="json"
    )
    assert resp.status_code == 200
    assert (resp.data["kind"], resp.data["name"]) == ("expense", "Ink & toner")
    assert [c["name"] for c in client.get(CATEGORIES, {"kind": "expense"}).data["results"]] == [
        "Ink & toner"
    ]


def test_accountant_reads_but_cannot_manage_categories(api, make_user, rent):
    client = api(make_user(DefaultRole.ACCOUNTANT))
    assert client.get(CATEGORIES).status_code == 200
    assert (
        client.post(CATEGORIES, {"kind": "expense", "name": "X"}, format="json").status_code == 403
    )


# --- reports --------------------------------------------------------------------------------


@time_machine.travel(datetime.datetime(2026, 12, 13, 6, tzinfo=datetime.UTC), tick=False)
def test_summary_endpoint_defaults_to_current_month(api, owner, org, rent, scrap):
    entry(org, owner, rent, "200")
    entry(org, owner, scrap, "50")
    resp = api(owner).get("/api/v1/reports/summary/")
    assert resp.status_code == 200
    body = resp.data
    assert (body["date_from"], body["date_to"]) == ("2026-12-01", "2026-12-31")
    assert (body["expenses"], body["other_income"], body["profit"]) == (
        "200.00",
        "50.00",
        "-150.00",
    )
    assert body["expenses_by_category"] == [
        {"category_id": rent.id, "category": "Rent", "amount": "200.00"}
    ]


def test_daily_endpoint(api, owner):
    resp = api(owner).get(
        "/api/v1/reports/daily/", {"date_from": "2026-11-01", "date_to": "2026-11-30"}
    )
    assert resp.status_code == 200
    assert len(resp.data) == 30
    assert resp.data[0] == {
        "date": "2026-11-01",
        "sales": "0.00",
        "collected": "0.00",
        "other_income": "0.00",
        "expenses": "0.00",
    }


@pytest.mark.parametrize(
    "params",
    [
        {"date_from": "2026-12-10", "date_to": "2026-12-01"},
        {"date_from": "bad"},
        {"date_from": "2020-01-01", "date_to": "2026-12-01"},  # daily range too long
    ],
)
def test_daily_endpoint_validates_range(api, owner, params):
    assert api(owner).get("/api/v1/reports/daily/", params).status_code == 400
