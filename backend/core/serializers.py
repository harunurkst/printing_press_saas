from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from core.models import Organization, User
from core.permissions import permissions_for


class LoginSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    password = serializers.CharField(max_length=128, trim_whitespace=False)


class OrganizationSerializer(serializers.ModelSerializer):
    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "address",
            "phone",
            "tagline",
            "proprietor",
            "email",
            "facebook",
        ]


class MeSerializer(serializers.ModelSerializer):
    organization = OrganizationSerializer(read_only=True)
    permissions = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "role",
            "organization",
            "permissions",
        ]

    def get_permissions(self, user) -> list[str]:
        return sorted(permissions_for(user))


class UserSerializer(serializers.ModelSerializer):
    password = serializers.CharField(
        write_only=True, required=False, trim_whitespace=False, max_length=128
    )

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "role", "is_active", "password"]

    def validate_password(self, value: str) -> str:
        validate_password(value, self.instance)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": ["This field is required."]})
        request = self.context["request"]
        if self.instance is not None and self.instance.pk == request.user.pk:
            if attrs.get("role", self.instance.role) != self.instance.role:
                raise serializers.ValidationError({"role": ["You cannot change your own role."]})
            if attrs.get("is_active") is False:
                raise serializers.ValidationError(
                    {"is_active": ["You cannot deactivate your own account."]}
                )
        return attrs

    def create(self, validated_data):
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user

    def update(self, instance, validated_data):
        password = validated_data.pop("password", None)
        if password:
            instance.set_password(password)
        return super().update(instance, validated_data)
