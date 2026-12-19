from unittest.mock import patch

import pytest
from django.core.management import CommandError, call_command

from core.models import DefaultRole, Organization, User
from finance.models import Category

pytestmark = pytest.mark.django_db
GETPASS = "core.management.commands.create_organization.getpass"


def test_creates_org_owner_and_default_categories():
    with patch(GETPASS, return_value="s3cure-owner-pass"):
        call_command("create_organization", "--name", "Al Karim", "--owner-username", "karim")
    org = Organization.objects.get(name="Al Karim")
    owner = User.objects.get(username="karim")
    assert (owner.organization, owner.role.key) == (org, DefaultRole.OWNER)
    assert owner.check_password("s3cure-owner-pass")
    assert Category.objects.filter(organization=org, name="Salary").exists()


def test_rejects_taken_username(owner):
    with pytest.raises(CommandError), patch(GETPASS, return_value="s3cure-owner-pass"):
        call_command("create_organization", "--name", "X", "--owner-username", owner.username)
    assert not Organization.objects.filter(name="X").exists()
