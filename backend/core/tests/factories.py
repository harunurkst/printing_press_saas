import factory

from core.models import DefaultRole, Organization, User
from core.services import default_role

DEFAULT_PASSWORD = "correct-horse-42"


class OrganizationFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Organization

    name = factory.Sequence(lambda n: f"Press {n}")


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User
        skip_postgeneration_save = True

    username = factory.Sequence(lambda n: f"user{n}")
    organization = factory.SubFactory(OrganizationFactory)
    role = DefaultRole.OWNER  # a default role's key, or a Role

    @classmethod
    def _create(cls, model_class, *args, **kwargs):
        if kwargs.get("organization") is None:
            kwargs["role"] = None
        elif isinstance(kwargs.get("role"), str):
            kwargs["role"] = default_role(kwargs["organization"], kwargs["role"])
        return super()._create(model_class, *args, **kwargs)

    @factory.post_generation
    def password(obj, create, extracted, **kwargs):  # noqa: N805
        obj.set_password(extracted or DEFAULT_PASSWORD)
        if create:
            obj.save(update_fields=["password"])
