import datetime

import pytest

from core.models import DefaultRole
from invoicing.tests.factories import make_invoice

pytestmark = pytest.mark.django_db

URL = "/api/v1/invoices/copies/"
DEC_1 = datetime.date(2026, 12, 1)
DEC_2 = datetime.date(2026, 12, 2)
DEC_5 = datetime.date(2026, 12, 5)


def test_full_memos_of_the_range_oldest_first(api, org, owner):
    make_invoice(org, owner, date=DEC_5, mobile="01700000005")
    make_invoice(org, owner, date=DEC_2, mobile="01700000002", total="700.00", advance="200")
    make_invoice(org, owner, date=DEC_1, mobile="01700000001")

    resp = api(owner).get(URL, {"date_from": "2026-12-01", "date_to": "2026-12-02"})

    assert resp.status_code == 200, resp.data
    assert resp.data["count"] == 2
    assert [m["date"] for m in resp.data["results"]] == ["2026-12-01", "2026-12-02"]
    memo = resp.data["results"][1]
    # Everything the printed memo needs, with the server's own figures.
    assert memo["customer"]["mobile"] == "01700000002"
    assert [i["description"] for i in memo["items"]] == ["Visiting card"]
    assert (memo["total"], memo["received"], memo["balance"]) == ("700.00", "200.00", "500.00")


@pytest.mark.parametrize(
    "params, field",
    [
        ({}, "date_from"),
        ({"date_from": "2026-12-01"}, "date_to"),
        ({"date_from": "2026-12-02", "date_to": "2026-12-01"}, "date_to"),
        ({"date_from": "2025-11-30", "date_to": "2026-12-01"}, "date_to"),  # over a year
        ({"date_from": "yesterday", "date_to": "2026-12-01"}, "date_from"),
    ],
)
def test_range_must_be_given_and_sensible(api, owner, params, field):
    resp = api(owner).get(URL, params)
    assert resp.status_code == 400
    assert field in resp.data


@pytest.mark.parametrize(
    "role",
    [DefaultRole.MANAGER, DefaultRole.ACCOUNTANT, DefaultRole.STAFF, DefaultRole.STOREKEEPER],
)
def test_roles_without_export_permission_get_403(api, make_user, role):
    resp = api(make_user(role)).get(URL, {"date_from": "2026-12-01", "date_to": "2026-12-02"})
    assert resp.status_code == 403


def test_other_press_memos_are_never_included(api, org, owner, other_org, make_user):
    make_invoice(other_org, make_user(DefaultRole.OWNER, organization=other_org), date=DEC_1)
    make_invoice(org, owner, date=DEC_1, name="Ours")

    resp = api(owner).get(URL, {"date_from": "2026-12-01", "date_to": "2026-12-01"})

    assert [m["customer"]["name"] for m in resp.data["results"]] == ["Ours"]
