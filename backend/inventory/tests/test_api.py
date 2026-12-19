import datetime
from decimal import Decimal

import pytest
import time_machine

from core.models import DefaultRole
from inventory import services
from inventory.models import StockItem, StockMovement
from inventory.tests.factories import StockItemFactory

pytestmark = pytest.mark.django_db

ITEMS = "/api/v1/stock-items/"
MOVEMENTS = "/api/v1/stock-movements/"


@pytest.fixture
def paper(org):
    return StockItemFactory(organization=org, name="Offset paper", reorder_level=Decimal("5"))


def stock_in(org, user, item, qty="10"):
    return services.record_stock_in(org, user, item.id, quantity=Decimal(qty))


# --- items ----------------------------------------------------------------------------------


def test_create_and_edit_item(api, make_user):
    client = api(make_user(DefaultRole.STOREKEEPER))
    resp = client.post(
        ITEMS, {"name": " Art card 300gsm ", "unit": "sheet", "reorder_level": "100"}, format="json"
    )
    assert resp.status_code == 201, resp.data
    assert resp.data == {
        "id": resp.data["id"],
        "name": "Art card 300gsm",
        "unit": "sheet",
        "reorder_level": "100.000",
        "is_active": True,
        "on_hand": "0.000",
        "is_low": True,
    }
    url = f"{ITEMS}{resp.data['id']}/"
    # the unit is fixed once created: changing it would change the meaning of past movements
    resp = client.patch(url, {"unit": "kg", "is_active": False}, format="json")
    assert resp.status_code == 200
    assert (resp.data["unit"], resp.data["is_active"]) == ("sheet", False)


@pytest.mark.parametrize(
    "payload,field",
    [
        ({"name": "offset PAPER", "unit": "ream"}, "name"),  # case-insensitive duplicate
        ({"name": "", "unit": "ream"}, "name"),
        ({"name": "Ink", "unit": "barrel"}, "unit"),
        ({"name": "Ink", "unit": "kg", "reorder_level": "-1"}, "reorder_level"),
    ],
)
def test_item_validation(api, owner, paper, payload, field):
    resp = api(owner).post(ITEMS, payload, format="json")
    assert resp.status_code == 400
    assert field in resp.data


def test_item_list_shows_on_hand_and_filters(api, owner, org, paper):
    plates = StockItemFactory(organization=org, name="CTP plate", reorder_level=Decimal("2"))
    StockItemFactory(organization=org, name="Old ink", is_active=False)
    stock_in(org, owner, paper, "3")
    stock_in(org, owner, plates, "20")
    client = api(owner)

    rows = client.get(ITEMS, {"is_active": "true"}).data["results"]
    assert [(r["name"], r["on_hand"], r["is_low"]) for r in rows] == [
        ("CTP plate", "20.000", False),
        ("Offset paper", "3.000", True),
    ]
    names = lambda params: [r["name"] for r in client.get(ITEMS, params).data["results"]]  # noqa: E731
    assert names({"low": "true", "is_active": "true"}) == ["Offset paper"]
    assert names({"search": "plate"}) == ["CTP plate"]
    assert len(names({})) == 3


def test_items_cannot_be_deleted(api, owner, paper):
    assert api(owner).delete(f"{ITEMS}{paper.id}/").status_code == 405


# --- movements ------------------------------------------------------------------------------


def test_stock_in_out_and_adjust(api, owner, paper):
    client = api(owner)
    resp = client.post(
        f"{ITEMS}{paper.id}/stock-in/",
        {"quantity": "10", "unit_cost": "950.00", "note": "Hasan Traders"},
        format="json",
    )
    assert resp.status_code == 201, resp.data
    assert (resp.data["type"], resp.data["quantity"], resp.data["unit_cost"]) == (
        "in",
        "10.000",
        "950.00",
    )
    assert resp.data["item"] == {"id": paper.id, "name": "Offset paper", "unit": "ream"}

    resp = client.post(f"{ITEMS}{paper.id}/stock-out/", {"quantity": "2.5"}, format="json")
    assert resp.status_code == 201, resp.data
    assert resp.data["quantity"] == "-2.500"

    resp = client.post(
        f"{ITEMS}{paper.id}/adjust/", {"counted": "7", "note": "Water damage"}, format="json"
    )
    assert resp.status_code == 201, resp.data
    assert (resp.data["type"], resp.data["quantity"]) == ("adjust", "-0.500")

    assert client.get(f"{ITEMS}{paper.id}/").data["on_hand"] == "7.000"


@pytest.mark.parametrize(
    "path,payload,field",
    [
        ("stock-in", {"quantity": "0"}, "quantity"),
        ("stock-in", {"quantity": "1.0005"}, "quantity"),
        ("stock-in", {"quantity": "1", "unit_cost": "-5"}, "unit_cost"),
        ("stock-in", {"quantity": "1", "date": "2999-01-01"}, "date"),
        ("stock-out", {"quantity": "11"}, "quantity"),  # only 10 on hand
        ("adjust", {"counted": "3"}, "note"),
        ("adjust", {"counted": "10", "note": "same"}, "counted"),
    ],
)
def test_movement_validation(api, owner, org, paper, path, payload, field):
    stock_in(org, owner, paper, "10")
    resp = api(owner).post(f"{ITEMS}{paper.id}/{path}/", payload, format="json")
    assert resp.status_code == 400
    assert field in resp.data
    assert StockMovement.objects.count() == 1


def test_movement_history_and_filters(api, owner, org, paper):
    plates = StockItemFactory(organization=org, name="CTP plate")
    with time_machine.travel(datetime.datetime(2026, 12, 1, 6, tzinfo=datetime.UTC), tick=False):
        old = stock_in(org, owner, paper)
    out = services.record_stock_out(org, owner, paper.id, quantity=Decimal("1"))
    other = stock_in(org, owner, plates)
    client = api(owner)

    ids = lambda params: [r["id"] for r in client.get(MOVEMENTS, params).data["results"]]  # noqa: E731
    assert ids({}) == [other.id, out.id, old.id]  # newest first
    assert ids({"item": paper.id}) == [out.id, old.id]
    assert ids({"type": "out"}) == [out.id]
    assert ids({"date_to": "2026-12-01"}) == [old.id]
    assert client.get(f"{MOVEMENTS}{old.id}/").data["created_by"] == owner.username


def test_movements_cannot_be_edited_or_deleted(api, owner, org, paper):
    m = stock_in(org, owner, paper)
    client = api(owner)
    assert client.patch(f"{MOVEMENTS}{m.id}/", {"quantity": "1"}, format="json").status_code == 405
    assert client.delete(f"{MOVEMENTS}{m.id}/").status_code == 405
    assert client.post(MOVEMENTS, {"item": paper.id, "quantity": "1"}).status_code == 405


# --- roles and tenancy ----------------------------------------------------------------------


@pytest.mark.parametrize(
    "role,can_edit",
    [
        (DefaultRole.MANAGER, True),
        (DefaultRole.STOREKEEPER, True),
        (DefaultRole.ACCOUNTANT, False),
        (DefaultRole.STAFF, False),
    ],
)
def test_stock_role_matrix(api, make_user, owner, org, paper, role, can_edit):
    stock_in(org, owner, paper, "10")
    client = api(make_user(role))

    def expect(resp, ok):
        assert resp.status_code == (ok if can_edit else 403), (role, resp.status_code)

    # every role may look at stock
    assert client.get(ITEMS).status_code == 200
    assert client.get(MOVEMENTS).status_code == 200
    expect(client.post(ITEMS, {"name": "New", "unit": "kg"}, format="json"), 201)
    expect(client.patch(f"{ITEMS}{paper.id}/", {"reorder_level": "1"}, format="json"), 200)
    expect(client.post(f"{ITEMS}{paper.id}/stock-in/", {"quantity": "1"}, format="json"), 201)
    expect(client.post(f"{ITEMS}{paper.id}/stock-out/", {"quantity": "1"}, format="json"), 201)
    expect(
        client.post(f"{ITEMS}{paper.id}/adjust/", {"counted": "1", "note": "x"}, format="json"),
        201,
    )


def test_other_tenant_stock_is_404(api, owner, other_org, make_user):
    stranger = make_user(organization=other_org)
    foreign = StockItemFactory(organization=other_org, name="Theirs")
    m = stock_in(other_org, stranger, foreign)
    client = api(owner)
    assert client.get(f"{ITEMS}{foreign.id}/").status_code == 404
    assert client.patch(f"{ITEMS}{foreign.id}/", {"name": "x"}, format="json").status_code == 404
    for path, payload in [
        ("stock-in", {"quantity": "1"}),
        ("stock-out", {"quantity": "1"}),
        ("adjust", {"counted": "0", "note": "x"}),
    ]:
        assert (
            client.post(f"{ITEMS}{foreign.id}/{path}/", payload, format="json").status_code == 404
        )
    assert client.get(f"{MOVEMENTS}{m.id}/").status_code == 404
    assert client.get(ITEMS).data["count"] == 0
    assert client.get(MOVEMENTS).data["count"] == 0
    assert StockItem.objects.with_on_hand().get(pk=foreign.pk).on_hand == Decimal("10")


def test_same_item_name_allowed_in_other_tenant(api, owner, other_org):
    StockItemFactory(organization=other_org, name="Offset paper")
    resp = api(owner).post(ITEMS, {"name": "Offset paper", "unit": "ream"}, format="json")
    assert resp.status_code == 201
