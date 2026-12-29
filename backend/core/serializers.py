from typing import cast

from django.contrib.auth.password_validation import validate_password
from django.utils import timezone
from rest_framework import serializers

from core import activity
from core.models import BackupFrequency, Organization, Role, User
from core.permissions import ALL_PERMISSIONS, permissions_for
from core.services import check_within_own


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


class RoleSerializer(serializers.ModelSerializer):
    """Output, plus the shape of what may be written (rules are in core.services)."""

    name = serializers.CharField(max_length=50, allow_blank=True)
    permissions = serializers.ListField(child=serializers.CharField(max_length=50), max_length=100)
    is_owner = serializers.BooleanField(read_only=True)
    user_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Role
        fields = ["id", "name", "key", "permissions", "is_owner", "user_count"]
        read_only_fields = ["key"]

    def to_representation(self, role: Role) -> dict:
        data = super().to_representation(role)
        if role.is_owner:
            data["permissions"] = sorted(ALL_PERMISSIONS)
        return data


class RoleSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ["id", "name", "key"]


class MeSerializer(serializers.ModelSerializer):
    role = RoleSummarySerializer(read_only=True)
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

    # Required on create; limited to the press's own roles in get_fields().
    role = serializers.PrimaryKeyRelatedField(queryset=Role.objects.none())

    class Meta:
        model = User
        fields = ["id", "username", "first_name", "last_name", "role", "is_active", "password"]

    def get_fields(self):
        fields = super().get_fields()
        org = self.context["request"].user.organization
        role = cast(serializers.PrimaryKeyRelatedField, fields["role"])
        role.queryset = Role.objects.filter(organization=org)
        return fields

    def validate_password(self, value: str) -> str:
        validate_password(value, self.instance)
        return value

    def validate(self, attrs):
        if self.instance is None and not attrs.get("password"):
            raise serializers.ValidationError({"password": ["This field is required."]})
        request = self.context["request"]
        if self.instance is not None and self.instance.role:
            check_within_own(request.user, self.instance.role)
        if "role" in attrs:
            check_within_own(request.user, attrs["role"], field="role")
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


class BackupEmailSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="backup_email", read_only=True)
    confirmed = serializers.BooleanField(source="backup_email_confirmed", read_only=True)
    enabled = serializers.BooleanField(source="backup_email_enabled", read_only=True)
    frequency = serializers.CharField(source="backup_email_frequency", read_only=True)

    class Meta:
        model = Organization
        fields = ["email", "confirmed", "enabled", "frequency"]


class BackupEmailInputSerializer(serializers.Serializer):
    email = serializers.EmailField(allow_blank=True, max_length=254)  # "" switches it off


class BackupEmailCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=10)


class BackupEmailEnabledSerializer(serializers.Serializer):
    enabled = serializers.BooleanField()


class BackupEmailFrequencySerializer(serializers.Serializer):
    frequency = serializers.ChoiceField(choices=BackupFrequency.choices)


class ActivityQuerySerializer(serializers.Serializer):
    """Filters of the activity log. The dates default to today."""

    date_from = serializers.DateField(required=False)
    date_to = serializers.DateField(required=False)
    user = serializers.IntegerField(required=False, min_value=1)
    kind = serializers.ChoiceField(choices=activity.KINDS, required=False)
    memo_no = serializers.IntegerField(required=False, min_value=1)

    def validate(self, attrs):
        today = timezone.localdate()
        attrs["date_from"] = attrs.get("date_from") or attrs.get("date_to") or today
        attrs["date_to"] = attrs.get("date_to") or max(attrs["date_from"], today)
        if attrs["date_from"] > attrs["date_to"]:
            raise serializers.ValidationError({"date_to": ["End date must be after start date."]})
        return attrs


class ActivityUserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ["id", "username"]
