from django.contrib.auth import authenticate, login, logout
from django.db.models import Count
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core import activity, services
from core.models import Organization, Role, User
from core.permissions import ActionPermission, IsTenantUser, has_perm, is_tenant_user
from core.serializers import (
    ActivityQuerySerializer,
    ActivityUserSerializer,
    BackupEmailCodeSerializer,
    BackupEmailEnabledSerializer,
    BackupEmailFrequencySerializer,
    BackupEmailInputSerializer,
    BackupEmailSerializer,
    LoginSerializer,
    MeSerializer,
    OrganizationSerializer,
    RoleSerializer,
    UserSerializer,
)


class TenantViewSet(viewsets.GenericViewSet):
    """Base for every tenant API view: scopes queries to the user's organization.

    Subclasses declare `required_permissions = {"list": "invoice.view", ...}`.
    Any action not listed is denied.

    List TenantViewSet FIRST in the bases (`class X(TenantViewSet, mixins.CreateModelMixin)`),
    otherwise DRF's mixins override perform_create and the organization isn't set.
    """

    permission_classes = [ActionPermission]
    required_permissions: dict[str, str] = {}

    @property
    def org(self) -> Organization:
        user = self.request.user
        # ActionPermission already guarantees this; re-check rather than trust it blindly.
        if not isinstance(user, User) or user.organization is None:
            raise PermissionDenied
        return user.organization

    def get_queryset(self):
        return super().get_queryset().filter(organization=self.org)

    def perform_create(self, serializer):
        serializer.save(organization=self.org, created_by=self.request.user)


@method_decorator(ensure_csrf_cookie, name="get")
class CsrfView(APIView):
    """GET once before login so the SPA has a csrftoken cookie to echo in X-CSRFToken."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response(status=status.HTTP_204_NO_CONTENT)


@method_decorator(csrf_protect, name="post")
class LoginView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(request, **serializer.validated_data)
        if user is None or not is_tenant_user(user):
            return Response(
                {"detail": "Invalid username or password."}, status=status.HTTP_400_BAD_REQUEST
            )
        login(request, user)  # rotates the session key
        return Response(MeSerializer(user).data)


class LogoutView(APIView):
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(APIView):
    permission_classes = [IsTenantUser]

    def get(self, request):
        return Response(MeSerializer(request.user).data)


class OrganizationView(APIView):
    """PATCH the signed-in user's own press: the details printed on memos.

    There is no id in the URL or body, so a user can only ever reach their own organization.
    Reading needs no endpoint: the details already come with /auth/me/.
    """

    permission_classes = [IsTenantUser]

    def patch(self, request):
        if not has_perm(request.user, "settings.manage"):
            raise PermissionDenied
        serializer = OrganizationSerializer(
            request.user.organization, data=request.data, partial=True
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class BackupEmailViewSet(TenantViewSet):
    """Where the press's daily export is emailed. Own press only: there is no id anywhere."""

    required_permissions = {
        action: "data.export" for action in ("list", "create", "confirm", "enabled", "frequency")
    }

    def list(self, request):
        return Response(BackupEmailSerializer(self.org).data)

    def create(self, request):
        data = BackupEmailInputSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        org = services.set_backup_email(self.org, request.user, **data.validated_data)
        return Response(BackupEmailSerializer(org).data)

    @action(detail=False, methods=["post"])
    def confirm(self, request):
        data = BackupEmailCodeSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        org = services.confirm_backup_email(self.org, request.user, **data.validated_data)
        return Response(BackupEmailSerializer(org).data)

    @action(detail=False, methods=["post"])
    def enabled(self, request):
        data = BackupEmailEnabledSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        org = services.set_backup_email_enabled(self.org, request.user, **data.validated_data)
        return Response(BackupEmailSerializer(org).data)

    @action(detail=False, methods=["post"])
    def frequency(self, request):
        data = BackupEmailFrequencySerializer(data=request.data)
        data.is_valid(raise_exception=True)
        org = services.set_backup_email_frequency(self.org, request.user, **data.validated_data)
        return Response(BackupEmailSerializer(org).data)


class RoleViewSet(
    TenantViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
):
    queryset = Role.objects.all()
    serializer_class = RoleSerializer
    required_permissions = {
        action: "users.manage"
        for action in ("list", "retrieve", "create", "partial_update", "destroy")
    }

    def get_queryset(self):
        return super().get_queryset().annotate(user_count=Count("users")).order_by("id")

    def _output(self, role_id: int, status_code=status.HTTP_200_OK) -> Response:
        role = self.get_queryset().get(pk=role_id)
        return Response(self.get_serializer(role).data, status=status_code)

    def create(self, request):
        data = self.get_serializer(data=request.data)
        data.is_valid(raise_exception=True)
        role = services.create_role(self.org, request.user, **data.validated_data)
        return self._output(role.pk, status.HTTP_201_CREATED)

    def partial_update(self, request, pk=None):
        role = self.get_object()  # 404 for other tenants before any work
        data = self.get_serializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        services.update_role(self.org, request.user, role.pk, **data.validated_data)
        return self._output(role.pk)

    def destroy(self, request, pk=None):
        role = self.get_object()
        services.delete_role(self.org, request.user, role.pk)
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserViewSet(
    TenantViewSet,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
):
    queryset = User.objects.order_by("username")
    serializer_class = UserSerializer
    required_permissions = {
        action: "users.manage"
        for action in ("list", "retrieve", "create", "update", "partial_update")
    }

    def perform_create(self, serializer):
        serializer.save(organization=self.org)


class ActivityViewSet(TenantViewSet):
    """Everything done in the press, newest first (core/activity.py). Read-only."""

    required_permissions = {"list": "activity.view", "users": "activity.view"}

    def list(self, request):
        query = ActivityQuerySerializer(data=request.query_params)
        query.is_valid(raise_exception=True)
        f = query.validated_data
        keys = activity.feed(
            self.org,
            date_from=f["date_from"],
            date_to=f["date_to"],
            user_id=f.get("user"),
            kind=f.get("kind"),
            memo_no=f.get("memo_no"),
        )
        page = self.paginate_queryset(keys)
        return self.get_paginated_response(activity.details(list(page or [])))

    @action(detail=False)
    def users(self, request):
        """Who can be picked in the "done by" filter: everyone of this press."""
        users = User.objects.filter(organization=self.org).order_by("username")
        page = self.paginate_queryset(users)
        return self.get_paginated_response(ActivityUserSerializer(page, many=True).data)
