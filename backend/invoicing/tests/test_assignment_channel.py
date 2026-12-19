"""Who a memo is assigned to, and whether it is an online or offline order. Both optional."""

import pytest

from core.models import DefaultRole
from invoicing.models import InvoiceChange
from invoicing.tests.factories import SectionFactory

pytestmark = pytest.mark.django_db

URL = "/api/v1/invoices/"


@pytest.fixture
def body(org, owner):
    section = SectionFactory(organization=org)
    return {
        "customer": {"mobile": "01712345678", "name": "Rahim"},
        "items": [{"section": section.pk, "description": "Card", "line_total": "100"}],
    }


def test_both_are_optional(api, owner, body):
    resp = api(owner).post(URL, body, format="json")

    assert resp.status_code == 201, resp.data
    assert (resp.data["assigned_to"], resp.data["channel"]) == ("", "")


def test_saved_edited_listed_and_kept_in_history(api, owner, body):
    client = api(owner)
    body.update(assigned_to="  Jamal ", channel="online")
    created = client.post(URL, body, format="json").data
    assert (created["assigned_to"], created["channel"]) == ("Jamal", "online")

    update = {
        "date": created["date"],
        "items": body["items"],
        "assigned_to": "Kamal",
        "channel": "offline",
    }
    resp = client.put(f"{URL}{created['id']}/", update, format="json")

    assert resp.status_code == 200, resp.data
    row = client.get(URL).data["results"][0]
    assert (row["assigned_to"], row["channel"]) == ("Kamal", "offline")
    changed = {c["field"] for c in InvoiceChange.objects.get().changes}
    assert changed == {"assigned_to", "channel"}


def test_filter_by_channel(api, owner, body):
    client = api(owner)
    online = client.post(URL, {**body, "channel": "online"}, format="json").data
    client.post(URL, {**body, "channel": "offline"}, format="json")
    client.post(URL, body, format="json")

    rows = client.get(URL, {"channel": "online"}).data["results"]

    assert [r["id"] for r in rows] == [online["id"]]


@pytest.mark.parametrize("extra", [{"channel": "phone"}, {"assigned_to": "x" * 101}])
def test_validation(api, owner, body, extra):
    resp = api(owner).post(URL, {**body, **extra}, format="json")

    assert resp.status_code == 400
    assert set(resp.data) == set(extra)


def test_counter_staff_can_set_them_on_a_new_memo(api, make_user, body):
    resp = api(make_user(DefaultRole.STAFF)).post(
        URL, {**body, "assigned_to": "Jamal"}, format="json"
    )

    assert resp.status_code == 201, resp.data
