from getpass import getpass

from django.contrib.auth.password_validation import validate_password
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from core.models import DefaultRole, Organization, User
from core.services import create_default_roles, default_role
from finance.services import create_default_categories
from website.services import website_for


class Command(BaseCommand):
    help = "Create a tenant organization (printing press) with its owner user."

    def add_arguments(self, parser):
        parser.add_argument("--name", required=True)
        parser.add_argument("--owner-username", required=True)
        parser.add_argument("--address", default="")
        parser.add_argument("--phone", default="")

    def handle(self, *args, **opts):
        if User.objects.filter(username=opts["owner_username"]).exists():
            raise CommandError("That username is already taken.")
        password = getpass("Owner password: ")
        validate_password(password)
        with transaction.atomic():
            org = Organization.objects.create(
                name=opts["name"], address=opts["address"], phone=opts["phone"]
            )
            create_default_roles(org)
            user = User(
                username=opts["owner_username"],
                organization=org,
                role=default_role(org, DefaultRole.OWNER),
            )
            user.set_password(password)
            user.save()
            create_default_categories(org)
            website_for(org)  # the starting website content
        self.stdout.write(self.style.SUCCESS(f"Created organization #{org.pk} '{org.name}'."))
