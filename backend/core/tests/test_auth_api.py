import pytest
from rest_framework.test import APIClient

from core.tests.factories import DEFAULT_PASSWORD, UserFactory

pytestmark = pytest.mark.django_db

LOGIN = "/api/v1/auth/login/"


def csrf_client():
    client = APIClient(enforce_csrf_checks=True)
    resp = client.get("/api/v1/auth/csrf/")
    assert resp.status_code == 204
    return client, client.cookies["csrftoken"].value


def test_login_success_returns_profile(owner):
    client, token = csrf_client()
    resp = client.post(
        LOGIN,
        {"username": owner.username, "password": DEFAULT_PASSWORD},
        HTTP_X_CSRFTOKEN=token,
    )
    assert resp.status_code == 200
    assert resp.data["username"] == owner.username
    assert resp.data["organization"]["name"] == owner.organization.name
    assert "invoice.create" in resp.data["permissions"]
    assert client.get("/api/v1/auth/me/").status_code == 200


def test_login_requires_csrf_token(owner):
    client = APIClient(enforce_csrf_checks=True)
    resp = client.post(LOGIN, {"username": owner.username, "password": DEFAULT_PASSWORD})
    assert resp.status_code == 403


def test_login_wrong_password_gives_generic_error(owner):
    resp = APIClient().post(LOGIN, {"username": owner.username, "password": "wrong-password"})
    assert resp.status_code == 400
    assert resp.data == {"detail": "Invalid username or password."}


def test_login_unknown_user_gives_same_generic_error():
    resp = APIClient().post(LOGIN, {"username": "nobody", "password": "wrong-password"})
    assert resp.data == {"detail": "Invalid username or password."}


def test_login_rejects_inactive_user(make_user):
    user = make_user(is_active=False)
    resp = APIClient().post(LOGIN, {"username": user.username, "password": DEFAULT_PASSWORD})
    assert resp.status_code == 400


def test_login_rejects_user_of_inactive_org(owner, org):
    org.is_active = False
    org.save()
    resp = APIClient().post(LOGIN, {"username": owner.username, "password": DEFAULT_PASSWORD})
    assert resp.status_code == 400


def test_login_rejects_platform_superuser_without_org():
    admin = UserFactory(organization=None, is_superuser=True, is_staff=True)
    resp = APIClient().post(LOGIN, {"username": admin.username, "password": DEFAULT_PASSWORD})
    assert resp.status_code == 400


def test_me_requires_login():
    assert APIClient().get("/api/v1/auth/me/").status_code == 401


def test_logout_ends_session(api, owner):
    client = api(owner)
    assert client.post("/api/v1/auth/logout/").status_code == 204
    assert client.get("/api/v1/auth/me/").status_code == 401


def test_signed_in_user_without_permission_gets_403_not_401(api, make_user):
    from core.models import DefaultRole

    resp = api(make_user(DefaultRole.STOREKEEPER)).get("/api/v1/invoices/")
    assert resp.status_code == 403
