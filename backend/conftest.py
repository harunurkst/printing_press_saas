import pytest
from rest_framework.test import APIClient

from core.models import Role
from core.tests.factories import OrganizationFactory, UserFactory


@pytest.fixture
def org():
    return OrganizationFactory(name="Al Karim Press")


@pytest.fixture
def other_org():
    return OrganizationFactory(name="Other Press")


@pytest.fixture
def make_user(org):
    def _make(role=Role.OWNER, organization=None, **kwargs):
        return UserFactory(role=role, organization=organization or org, **kwargs)

    return _make


@pytest.fixture
def owner(make_user):
    return make_user(Role.OWNER)


@pytest.fixture
def api():
    """api(user) -> APIClient logged in through a real session."""

    def _client(user=None):
        client = APIClient()
        if user is not None:
            client.force_login(user)
        return client

    return _client
