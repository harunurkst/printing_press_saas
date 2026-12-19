from decimal import Decimal

import pytest

from core.models import DefaultRole
from invoicing import services
from invoicing.models import Invoice, InvoiceStatus
from invoicing.tests.factories import CustomerFactory, SectionFactory, make_invoice

pytestmark = pytest.mark.django_db

INVOICES = "/api/v1/invoices/"
CUSTOMERS = "/api/v1/customers/"
SECTIONS = "/api/v1/sections/"


@pytest.fixture
def section(org):
    return SectionFactory(organization=org, name="Offset")


def invoice_payload(section, **overrides):
    payload = {
        "customer": {"mobile": "01712345678", "name": "Rahim", "address": "Mirpur"},
        "items": [
            {
                "description": "Visiting card",
                "quantity": "2",
                "unit_price": "250.00",
                "section": section.id,
            }
        ],
        "discount": "0",
        "advance_amount": "100",
        "advance_method": "cash",
    }
    payload.update(overrides)
    return payload


# --- invoices: happy paths ----------------------------------------------------------------


def test_create_invoice(api, owner, section):
    resp = api(owner).post(INVOICES, invoice_payload(section), format="json")
    assert resp.status_code == 201, resp.data
    body = resp.data
    assert body["memo_no"] == 1
    assert (body["total"], body["paid"], body["due"]) == ("500.00", "100.00", "400.00")
    assert body["payment_status"] == "partial"
    assert body["customer"]["mobile"] == "01712345678"
    assert body["items"][0]["section"] == {"id": section.id, "name": "Offset"}
    assert body["sections"] == ["Offset"]
    assert body["order_status"] == "pending"
    assert (body["delivery_date"], body["payment_due_date"]) == (None, None)
    assert len(body["items"]) == 1 and len(body["payments"]) == 1


def test_client_cannot_set_memo_no_totals_or_org(api, owner, section, other_org):
    payload = invoice_payload(
        section, memo_no=999, total="1", subtotal="1", organization=other_org.id
    )
    resp = api(owner).post(INVOICES, payload, format="json")
    assert resp.status_code == 201
    inv = Invoice.objects.get()
    assert (inv.memo_no, inv.total, inv.organization_id) == (
        1,
        Decimal("500"),
        owner.organization_id,
    )


def test_list_invoices_with_balance_and_filters(api, owner, org, section):
    make_invoice(org, owner, total="1000", advance="1000", section=section)
    due = make_invoice(org, owner, total="500", advance="100", mobile="01812345678")
    client = api(owner)

    resp = client.get(INVOICES)
    assert resp.status_code == 200
    assert [r["memo_no"] for r in resp.data["results"]] == [2, 1]  # newest first
    assert resp.data["results"][1]["payment_status"] == "paid"

    resp = client.get(INVOICES, {"has_due": "true"})
    assert [r["id"] for r in resp.data["results"]] == [due.id]
    assert resp.data["results"][0]["due"] == "400.00"

    resp = client.get(INVOICES, {"mobile": "+8801812345678"})
    assert [r["id"] for r in resp.data["results"]] == [due.id]

    resp = client.get(INVOICES, {"memo_no": 1, "section": section.id})
    assert [r["memo_no"] for r in resp.data["results"]] == [1]


# --- invoices: `q` search box (memo no., any part of a mobile, or customer name) --------------


@pytest.fixture
def searchable(org, owner):
    """Memos 1..3 for three customers, plus another press's memo that must never show."""
    return [
        make_invoice(org, owner, mobile="01711000017", name="Rahim Uddin"),
        make_invoice(org, owner, mobile="01812456789", name="Karim Printers"),
        make_invoice(org, owner, mobile="01912999999", name="Salma Begum"),
    ]


def _memo_nos(resp):
    assert resp.status_code == 200, resp.data
    return [r["memo_no"] for r in resp.data["results"]]


def test_search_by_memo_number_puts_exact_match_first(api, owner, org, searchable):
    # "1" is memo #1 and also part of every mobile: the exact memo must be on top.
    assert _memo_nos(api(owner).get(INVOICES, {"q": "1"}))[0] == 1
    assert _memo_nos(api(owner).get(INVOICES, {"q": " 3 "})) == [3]  # no mobile contains a 3


def test_search_by_any_part_of_mobile(api, owner, searchable):
    client = api(owner)
    assert _memo_nos(client.get(INVOICES, {"q": "01812"})) == [2]  # start
    assert _memo_nos(client.get(INVOICES, {"q": "999999"})) == [3]  # end
    assert _memo_nos(client.get(INVOICES, {"q": "+880 1812-456789"})) == [2]  # formatted
    assert _memo_nos(client.get(INVOICES, {"q": "8801812"})) == [2]  # country code, partial


def test_search_by_customer_name_ignores_case(api, owner, searchable):
    client = api(owner)
    assert _memo_nos(client.get(INVOICES, {"q": "karim"})) == [2]
    assert _memo_nos(client.get(INVOICES, {"q": "BEGUM"})) == [3]
    assert _memo_nos(client.get(INVOICES, {"q": "nobody"})) == []


def test_search_combines_with_other_filters(api, owner, org, searchable):
    services.add_payment(org, owner, searchable[1].id, amount=Decimal("1000"), method="cash")
    resp = api(owner).get(INVOICES, {"q": "karim", "has_due": "true"})
    assert _memo_nos(resp) == []


def test_search_never_shows_other_tenants_memos(api, owner, other_org, make_user, searchable):
    other_owner = make_user(DefaultRole.OWNER, organization=other_org)
    make_invoice(other_org, other_owner, mobile="01812456789", name="Karim Printers")
    assert _memo_nos(api(owner).get(INVOICES, {"q": "karim"})) == [2]


def test_search_with_very_long_number_does_not_error(api, owner, searchable):
    assert _memo_nos(api(owner).get(INVOICES, {"q": "9" * 30})) == []


# --- invoice items: optional GSM (paper weight) -------------------------------------------


def test_items_keep_optional_gsm(api, owner, section):
    payload = invoice_payload(
        section,
        items=[
            {
                "description": "Visiting card",
                "quantity": "500",
                "unit_price": "1.50",
                "gsm": 300,
                "section": section.id,
            },
            {"description": "Binding", "quantity": "1", "unit_price": "100", "section": section.id},
        ],
    )
    resp = api(owner).post(INVOICES, payload, format="json")
    assert resp.status_code == 201, resp.data
    assert [i["gsm"] for i in resp.data["items"]] == [300, None]


def test_update_changes_gsm(api, owner, org, section):
    inv = make_invoice(org, owner, total="1000", section=section)
    payload = {
        "date": str(inv.date),
        "items": [
            {
                "description": "Poster",
                "quantity": "10",
                "unit_price": "20",
                "gsm": "130",
                "section": section.id,
            }
        ],
    }
    resp = api(owner).put(f"{INVOICES}{inv.id}/", payload, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["items"][0]["gsm"] == 130


@pytest.mark.parametrize("gsm", [0, -80, "abc", 80.5])
def test_invalid_gsm_is_rejected(api, owner, section, gsm):
    item = {
        "description": "Card",
        "quantity": "1",
        "unit_price": "10",
        "gsm": gsm,
        "section": section.id,
    }
    resp = api(owner).post(INVOICES, invoice_payload(section, items=[item]), format="json")
    assert resp.status_code == 400
    assert "gsm" in resp.data["items"][0]


def test_take_payment(api, owner, org):
    inv = make_invoice(org, owner, total="1000")
    resp = api(owner).post(
        f"{INVOICES}{inv.id}/payments/", {"amount": "250.50", "method": "nagad"}, format="json"
    )
    assert resp.status_code == 201, resp.data
    assert (resp.data["paid"], resp.data["due"]) == ("250.50", "749.50")


def test_update_invoice(api, owner, org, section):
    inv = make_invoice(org, owner, total="1000", section=section)
    payload = {
        "date": str(inv.date),
        "delivery_date": str(inv.date),
        "items": [
            {"description": "Poster", "quantity": "10", "unit_price": "20", "section": section.id}
        ],
        "discount": "50",
        "note": "updated",
    }
    resp = api(owner).put(f"{INVOICES}{inv.id}/", payload, format="json")
    assert resp.status_code == 200, resp.data
    assert (resp.data["total"], resp.data["note"]) == ("150.00", "updated")
    assert resp.data["delivery_date"] == str(inv.date)


def test_cancel_invoice(api, owner, org):
    inv = make_invoice(org, owner, total="1000", advance="300")
    resp = api(owner).post(
        f"{INVOICES}{inv.id}/cancel/",
        {"reason": "Duplicate", "refund_method": "cash"},
        format="json",
    )
    assert resp.status_code == 200, resp.data
    assert resp.data["status"] == InvoiceStatus.CANCELLED
    assert resp.data["payment_status"] == "cancelled"
    assert resp.data["paid"] == "0.00"


def test_list_has_constant_query_count(api, owner, org, django_assert_max_num_queries):
    for i in range(5):
        make_invoice(org, owner, mobile=f"0171234567{i}")
    client = api(owner)
    with django_assert_max_num_queries(8):  # session, user, org, role, count, page, item sections
        assert client.get(INVOICES).status_code == 200


# --- invoices: validation ------------------------------------------------------------------


@pytest.mark.parametrize(
    "overrides,field",
    [
        ({"items": []}, "items"),
        ({"items": [{"description": "x", "quantity": "1", "unit_price": "1"}]}, "items"),
        (
            {"items": [{"description": "x", "quantity": "1", "unit_price": "1", "section": 0}]},
            "items",
        ),
        ({"payment_due_date": "2000-01-01"}, "payment_due_date"),
        ({"items": [{"description": "x", "quantity": "0", "unit_price": "1"}]}, "items"),
        ({"items": [{"description": "x", "quantity": "1", "unit_price": "-1"}]}, "items"),
        ({"discount": "-1"}, "discount"),
        ({"discount": "501"}, "discount"),
        ({"advance_amount": "500.01"}, "advance"),
        ({"customer": {"mobile": "123", "name": "X"}}, "customer.mobile"),
        ({"items": [{"description": "x", "quantity": "1", "unit_price": "1"}] * 101}, "items"),
    ],
)
def test_create_invoice_validation(api, owner, section, overrides, field):
    payload = invoice_payload(section)
    payload.update(overrides)
    resp = api(owner).post(INVOICES, payload, format="json")
    assert resp.status_code == 400
    assert field.split(".")[0] in resp.data or field in resp.data, resp.data
    assert not Invoice.objects.exists()


def test_overpayment_returns_400(api, owner, org):
    inv = make_invoice(org, owner, total="100")
    resp = api(owner).post(
        f"{INVOICES}{inv.id}/payments/", {"amount": "100.01", "method": "cash"}, format="json"
    )
    assert resp.status_code == 400
    assert "amount" in resp.data


def test_cancel_requires_reason(api, owner, org):
    inv = make_invoice(org, owner)
    resp = api(owner).post(f"{INVOICES}{inv.id}/cancel/", {"reason": ""}, format="json")
    assert resp.status_code == 400


# --- invoices: roles ------------------------------------------------------------------------


@pytest.mark.parametrize(
    "role,can_create,can_pay,can_cancel",
    [
        (DefaultRole.MANAGER, True, True, True),
        (DefaultRole.ACCOUNTANT, True, True, False),
        (DefaultRole.STAFF, True, False, False),
        (DefaultRole.STOREKEEPER, False, False, False),
    ],
)
def test_invoice_role_matrix(
    api, make_user, owner, org, section, role, can_create, can_pay, can_cancel
):
    client = api(make_user(role))
    inv = make_invoice(org, owner, total="1000", section=section)

    def expect(resp, allowed, ok):
        assert resp.status_code == (ok if allowed else 403), (role, resp.status_code)

    expect(client.post(INVOICES, invoice_payload(section), format="json"), can_create, 201)
    expect(
        client.post(
            f"{INVOICES}{inv.id}/payments/", {"amount": "1", "method": "cash"}, format="json"
        ),
        can_pay,
        201,
    )
    expect(
        client.post(f"{INVOICES}{inv.id}/cancel/", {"reason": "x"}, format="json"), can_cancel, 200
    )


def test_anonymous_is_rejected(api):
    assert api().get(INVOICES).status_code == 401


def test_invoices_cannot_be_deleted(api, owner, org):
    inv = make_invoice(org, owner)
    assert api(owner).delete(f"{INVOICES}{inv.id}/").status_code == 405


# --- tenant isolation -----------------------------------------------------------------------


def test_other_tenant_invoice_is_404_everywhere(api, owner, make_user, other_org):
    stranger = make_user(organization=other_org)
    foreign = make_invoice(other_org, stranger, total="1000")
    client = api(owner)
    assert client.get(f"{INVOICES}{foreign.id}/").status_code == 404
    assert (
        client.post(
            f"{INVOICES}{foreign.id}/payments/", {"amount": "1", "method": "cash"}, format="json"
        ).status_code
        == 404
    )
    assert (
        client.post(f"{INVOICES}{foreign.id}/cancel/", {"reason": "x"}, format="json").status_code
        == 404
    )
    assert client.get(INVOICES).data["count"] == 0
    assert not foreign.payments.exists()


def test_other_tenant_customer_and_section_are_404(api, owner, other_org):
    customer = CustomerFactory(organization=other_org)
    section = SectionFactory(organization=other_org)
    client = api(owner)
    assert client.get(f"{CUSTOMERS}{customer.id}/").status_code == 404
    assert (
        client.patch(f"{CUSTOMERS}{customer.id}/", {"name": "x"}, format="json").status_code == 404
    )
    assert client.get(f"{SECTIONS}{section.id}/").status_code == 404
    assert client.get(CUSTOMERS, {"mobile": customer.mobile}).data["count"] == 0


# --- customers ------------------------------------------------------------------------------


def test_customer_lookup_by_mobile_with_due(api, owner, org):
    inv = make_invoice(org, owner, total="1000", advance="250", mobile="01712345678")
    client = api(owner)
    resp = client.get(CUSTOMERS, {"mobile": "017-1234-5678"})
    assert resp.status_code == 200
    assert [c["id"] for c in resp.data["results"]] == [inv.customer_id]

    resp = client.get(f"{CUSTOMERS}{inv.customer_id}/")
    assert resp.data["total_due"] == "750.00"

    resp = client.get(f"{CUSTOMERS}{inv.customer_id}/invoices/")
    assert [r["id"] for r in resp.data["results"]] == [inv.id]


def test_customer_lookup_with_invalid_mobile_returns_empty(api, owner):
    resp = api(owner).get(CUSTOMERS, {"mobile": "abc"})
    assert resp.status_code == 200 and resp.data["count"] == 0


def test_create_customer_normalizes_and_enforces_unique_mobile_per_org(api, owner, other_org):
    CustomerFactory(organization=other_org, mobile="01712345678")  # other tenant: no clash
    client = api(owner)
    resp = client.post(CUSTOMERS, {"mobile": "+8801712345678", "name": "Rahim"}, format="json")
    assert resp.status_code == 201, resp.data
    assert resp.data["mobile"] == "01712345678"
    resp = client.post(CUSTOMERS, {"mobile": "01712345678", "name": "Dup"}, format="json")
    assert resp.status_code == 400
    assert "mobile" in resp.data


def test_storekeeper_cannot_see_customers(api, make_user):
    assert api(make_user(DefaultRole.STOREKEEPER)).get(CUSTOMERS).status_code == 403


# --- sections -------------------------------------------------------------------------------


def test_manager_manages_sections_staff_only_reads(api, make_user):
    manager = api(make_user(DefaultRole.MANAGER))
    resp = manager.post(SECTIONS, {"name": "Binding"}, format="json")
    assert resp.status_code == 201
    assert manager.post(SECTIONS, {"name": "binding"}, format="json").status_code == 400

    staff = api(make_user(DefaultRole.STAFF))
    assert staff.get(SECTIONS).data["count"] == 1
    assert staff.post(SECTIONS, {"name": "Digital"}, format="json").status_code == 403


def test_payment_ignores_client_amount_tricks(api, owner, org):
    """Amounts with more than 2 decimals are rejected, not silently rounded."""
    inv = make_invoice(org, owner, total="100")
    resp = api(owner).post(
        f"{INVOICES}{inv.id}/payments/", {"amount": "10.005", "method": "cash"}, format="json"
    )
    assert resp.status_code == 400
    assert services.customer_due(inv.customer) == Decimal("100")


# --- per-item sections in list and filter -------------------------------------------------


def test_list_shows_each_section_once_and_filters_by_item_section(api, owner, org, section):
    binding = SectionFactory(organization=org, name="Binding")
    payload = invoice_payload(
        section,
        items=[
            {"description": "Card", "quantity": "1", "unit_price": "10", "section": section.id},
            {"description": "Bind", "quantity": "1", "unit_price": "5", "section": binding.id},
            {"description": "Card 2", "quantity": "1", "unit_price": "5", "section": section.id},
        ],
        advance_amount="0",
    )
    client = api(owner)
    assert client.post(INVOICES, payload, format="json").status_code == 201
    make_invoice(org, owner, mobile="01812345678", section=section)

    rows = client.get(INVOICES).data["results"]
    assert rows[1]["sections"] == ["Offset", "Binding"]
    assert [
        r["memo_no"] for r in client.get(INVOICES, {"section": binding.id}).data["results"]
    ] == [1]
    assert len(client.get(INVOICES, {"section": section.id}).data["results"]) == 2


def test_item_section_of_other_tenant_is_rejected(api, owner, other_org, section):
    foreign = SectionFactory(organization=other_org)
    item = {"description": "Card", "quantity": "1", "unit_price": "1", "section": foreign.id}
    resp = api(owner).post(INVOICES, invoice_payload(section, items=[item]), format="json")
    assert resp.status_code == 400
    assert "items" in resp.data
    assert not Invoice.objects.exists()


# --- order status ---------------------------------------------------------------------------


def _order_status_url(inv):
    return f"{INVOICES}{inv.id}/order-status/"


def test_set_order_status_and_filter(api, owner, org):
    inv = make_invoice(org, owner)
    make_invoice(org, owner, mobile="01812345678")
    client = api(owner)
    resp = client.post(_order_status_url(inv), {"order_status": "ready"}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["order_status"] == "ready"
    rows = client.get(INVOICES, {"order_status": "ready"}).data["results"]
    assert [r["id"] for r in rows] == [inv.id]


def test_set_order_status_validation(api, owner, org):
    inv = make_invoice(org, owner)
    client = api(owner)
    resp = client.post(_order_status_url(inv), {"order_status": "shipped"}, format="json")
    assert resp.status_code == 400 and "order_status" in resp.data
    client.post(f"{INVOICES}{inv.id}/cancel/", {"reason": "dup"}, format="json")
    resp = client.post(_order_status_url(inv), {"order_status": "ready"}, format="json")
    assert resp.status_code == 400


@pytest.mark.parametrize(
    "role,allowed",
    [
        (DefaultRole.MANAGER, True),
        (DefaultRole.ACCOUNTANT, True),
        (DefaultRole.STAFF, True),
        (DefaultRole.STOREKEEPER, False),
    ],
)
def test_order_status_role_matrix(api, make_user, owner, org, role, allowed):
    inv = make_invoice(org, owner)
    resp = api(make_user(role)).post(
        _order_status_url(inv), {"order_status": "working"}, format="json"
    )
    assert resp.status_code == (200 if allowed else 403)


def test_order_status_of_other_tenant_is_404(api, owner, make_user, other_org):
    foreign = make_invoice(other_org, make_user(organization=other_org))
    resp = api(owner).post(_order_status_url(foreign), {"order_status": "ready"}, format="json")
    assert resp.status_code == 404
    foreign.refresh_from_db()
    assert foreign.order_status == "pending"
