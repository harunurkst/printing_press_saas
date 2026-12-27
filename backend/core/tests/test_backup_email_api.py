import re

import pytest
from django.core import mail

from core.models import DefaultRole

pytestmark = pytest.mark.django_db

URL = "/api/v1/backup-email/"
CONFIRM = "/api/v1/backup-email/confirm/"
ENABLED = "/api/v1/backup-email/enabled/"
FREQUENCY = "/api/v1/backup-email/frequency/"


def mailed_code() -> str:
    match = re.search(r"\b\d{6}\b", mail.outbox[-1].body)
    assert match
    return match.group()


def test_new_address_is_mailed_a_code_and_waits_for_it(api, owner):
    client = api(owner)
    resp = client.post(URL, {"email": " owner@example.com "}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data == {
        "email": "owner@example.com",
        "confirmed": False,
        "enabled": True,
        "frequency": "daily",
    }
    assert [m.to for m in mail.outbox] == [["owner@example.com"]]
    assert client.get(URL).data == {
        "email": "owner@example.com",
        "confirmed": False,
        "enabled": True,
        "frequency": "daily",
    }


def test_typing_the_mailed_code_confirms_the_address(api, owner):
    client = api(owner)
    client.post(URL, {"email": "owner@example.com"}, format="json")
    resp = client.post(CONFIRM, {"code": mailed_code()}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data == {
        "email": "owner@example.com",
        "confirmed": True,
        "enabled": True,
        "frequency": "daily",
    }


def test_wrong_code_is_rejected(api, owner):
    client = api(owner)
    client.post(URL, {"email": "owner@example.com"}, format="json")
    wrong = "000000" if mailed_code() != "000000" else "111111"
    resp = client.post(CONFIRM, {"code": wrong}, format="json")
    assert resp.status_code == 400
    assert "code" in resp.data
    assert client.get(URL).data["confirmed"] is False


def test_code_of_an_earlier_address_does_not_confirm_a_new_one(api, owner):
    client = api(owner)
    client.post(URL, {"email": "first@example.com"}, format="json")
    old_code = mailed_code()
    client.post(URL, {"email": "second@example.com"}, format="json")
    assert mailed_code() != old_code
    assert client.post(CONFIRM, {"code": old_code}, format="json").status_code == 400


def test_confirming_with_no_address_is_rejected(api, owner):
    resp = api(owner).post(CONFIRM, {"code": "123456"}, format="json")
    assert resp.status_code == 400
    assert "code" in resp.data


def test_changing_a_confirmed_address_needs_a_new_code(api, owner):
    client = api(owner)
    client.post(URL, {"email": "first@example.com"}, format="json")
    client.post(CONFIRM, {"code": mailed_code()}, format="json")
    resp = client.post(URL, {"email": "second@example.com"}, format="json")
    assert resp.data == {
        "email": "second@example.com",
        "confirmed": False,
        "enabled": True,
        "frequency": "daily",
    }


def test_saving_the_confirmed_address_again_keeps_it_confirmed(api, owner):
    client = api(owner)
    client.post(URL, {"email": "owner@example.com"}, format="json")
    client.post(CONFIRM, {"code": mailed_code()}, format="json")
    resp = client.post(URL, {"email": "owner@example.com"}, format="json")
    assert resp.data == {
        "email": "owner@example.com",
        "confirmed": True,
        "enabled": True,
        "frequency": "daily",
    }
    assert len(mail.outbox) == 1


def test_blank_address_switches_the_daily_email_off(api, owner):
    client = api(owner)
    client.post(URL, {"email": "owner@example.com"}, format="json")
    client.post(CONFIRM, {"code": mailed_code()}, format="json")
    resp = client.post(URL, {"email": ""}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data == {"email": "", "confirmed": False, "enabled": True, "frequency": "daily"}
    assert len(mail.outbox) == 1


def test_address_is_not_saved_when_the_code_cannot_be_mailed(api, owner, settings):
    # Nothing listens on this port, so sending fails the way a wrong mail setup does.
    settings.EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
    settings.EMAIL_HOST, settings.EMAIL_PORT, settings.EMAIL_TIMEOUT = "127.0.0.1", 9, 1
    client = api(owner)
    resp = client.post(URL, {"email": "owner@example.com"}, format="json")
    assert resp.status_code == 400
    assert "email" in resp.data
    assert client.get(URL).data == {
        "email": "",
        "confirmed": False,
        "enabled": True,
        "frequency": "daily",
    }


@pytest.mark.parametrize("payload", [{"email": "not-an-email"}, {}])
def test_invalid_address_is_rejected(api, owner, payload):
    resp = api(owner).post(URL, payload, format="json")
    assert resp.status_code == 400
    assert "email" in resp.data
    assert mail.outbox == []


@pytest.mark.parametrize(
    "role",
    [DefaultRole.MANAGER, DefaultRole.ACCOUNTANT, DefaultRole.STAFF, DefaultRole.STOREKEEPER],
)
def test_roles_without_export_permission_get_403(api, make_user, role):
    client = api(make_user(role))
    assert client.get(URL).status_code == 403
    assert client.post(URL, {"email": "me@example.com"}, format="json").status_code == 403
    assert client.post(CONFIRM, {"code": "123456"}, format="json").status_code == 403
    assert (
        client.post(ENABLED, {"enabled": False, "frequency": "daily"}, format="json").status_code
        == 403
    )


def test_anonymous_gets_401(api):
    assert api().get(URL).status_code == 401


def test_only_own_press_changes_and_one_press_code_fails_at_another(
    api, owner, make_user, other_org
):
    other_owner = make_user(DefaultRole.OWNER, organization=other_org)
    api(other_owner).post(URL, {"email": "shared@example.com"}, format="json")
    other_code = mailed_code()

    client = api(owner)
    client.post(URL, {"email": "shared@example.com"}, format="json")
    assert client.post(CONFIRM, {"code": other_code}, format="json").status_code == 400
    other_org.refresh_from_db()
    assert (other_org.backup_email, other_org.backup_email_confirmed) == (
        "shared@example.com",
        False,
    )


def confirmed_client(api, user, email="owner@example.com"):
    client = api(user)
    client.post(URL, {"email": email}, format="json")
    client.post(CONFIRM, {"code": mailed_code()}, format="json")
    return client


def test_switching_off_keeps_the_confirmed_address_and_on_needs_no_new_code(api, owner):
    client = confirmed_client(api, owner)
    resp = client.post(ENABLED, {"enabled": False, "frequency": "daily"}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data == {
        "email": "owner@example.com",
        "confirmed": True,
        "enabled": False,
        "frequency": "daily",
    }
    resp = client.post(ENABLED, {"enabled": True, "frequency": "daily"}, format="json")
    assert resp.data == {
        "email": "owner@example.com",
        "confirmed": True,
        "enabled": True,
        "frequency": "daily",
    }
    assert len(mail.outbox) == 1  # only the first code


def test_new_address_after_switching_off_starts_switched_on(api, owner):
    client = confirmed_client(api, owner)
    client.post(ENABLED, {"enabled": False, "frequency": "daily"}, format="json")
    resp = client.post(URL, {"email": "new@example.com"}, format="json")
    assert resp.data == {
        "email": "new@example.com",
        "confirmed": False,
        "enabled": True,
        "frequency": "daily",
    }


@pytest.mark.parametrize("payload", [{}, {"enabled": "maybe"}])
def test_switch_needs_a_yes_or_no(api, owner, payload):
    resp = confirmed_client(api, owner).post(ENABLED, payload, format="json")
    assert resp.status_code == 400
    assert "enabled" in resp.data


def test_switch_is_refused_until_the_address_is_confirmed(api, owner):
    client = api(owner)
    client.post(URL, {"email": "owner@example.com"}, format="json")
    resp = client.post(ENABLED, {"enabled": False, "frequency": "daily"}, format="json")
    assert resp.status_code == 400
    assert "enabled" in resp.data


def test_switching_off_one_press_leaves_the_other_on(api, owner, make_user, other_org):
    other_client = confirmed_client(api, make_user(DefaultRole.OWNER, organization=other_org))
    confirmed_client(api, owner).post(
        ENABLED, {"enabled": False, "frequency": "daily"}, format="json"
    )
    assert other_client.get(URL).data["enabled"] is True


def test_owner_chooses_weekly_and_back_to_daily(api, owner):
    client = confirmed_client(api, owner)
    resp = client.post(FREQUENCY, {"frequency": "weekly"}, format="json")
    assert resp.status_code == 200, resp.data
    assert resp.data["frequency"] == "weekly"
    assert client.get(URL).data["frequency"] == "weekly"
    resp = client.post(FREQUENCY, {"frequency": "daily"}, format="json")
    assert resp.data["frequency"] == "daily"


@pytest.mark.parametrize("payload", [{}, {"frequency": "monthly"}])
def test_frequency_must_be_daily_or_weekly(api, owner, payload):
    resp = api(owner).post(FREQUENCY, payload, format="json")
    assert resp.status_code == 400
    assert "frequency" in resp.data
    assert api(owner).get(URL).data["frequency"] == "daily"


def test_choosing_weekly_changes_only_own_press(api, owner, make_user, other_org):
    other_client = api(make_user(DefaultRole.OWNER, organization=other_org))
    api(owner).post(FREQUENCY, {"frequency": "weekly"}, format="json")
    assert other_client.get(URL).data["frequency"] == "daily"
