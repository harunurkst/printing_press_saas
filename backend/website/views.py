from django.shortcuts import get_object_or_404
from rest_framework import mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from core.permissions import IsTenantUser, has_perm
from core.views import TenantViewSet
from website import services
from website.models import Category, Item, Website
from website.serializers import (
    CategorySerializer,
    ItemSerializer,
    MoveSerializer,
    PhotoSerializer,
    WebsiteSerializer,
    public_organization,
    site_data,
)

PERMISSION = "settings.manage"


class PublicSiteView(APIView):
    """GET /site/: what the public website shows. No sign-in; only switched-on content.

    404 when this server shows no press's website; the page then keeps its built-in content.
    """

    permission_classes = [AllowAny]
    authentication_classes: list = []  # visitors have no session; skip CSRF/session work

    def get(self, request):
        press = public_organization()
        website = Website.objects.filter(organization=press).first() if press else None
        if website is None:
            raise NotFound
        return Response(site_data(website, editor=False))


class WebsiteView(APIView):
    """GET/PATCH /website/: the signed-in user's own press's website (no id anywhere)."""

    permission_classes = [IsTenantUser]

    def _website(self, request) -> Website:
        if not has_perm(request.user, PERMISSION):
            raise PermissionDenied
        return services.website_for(request.user.organization)

    def get(self, request):
        return Response(site_data(self._website(request), editor=True))

    def patch(self, request):
        website = self._website(request)
        serializer = WebsiteSerializer(website, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(site_data(website, editor=True))


class WebsiteLogoView(APIView):
    """PUT a new logo (multipart `image`) or DELETE it."""

    permission_classes = [IsTenantUser]

    def _check(self, request) -> None:
        if not has_perm(request.user, PERMISSION):
            raise PermissionDenied

    def put(self, request):
        self._check(request)
        serializer = PhotoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        website = services.set_logo(
            request.user.organization, request.user, serializer.validated_data["image"]
        )
        return Response(WebsiteSerializer(website).data)

    def delete(self, request):
        self._check(request)
        website = services.set_logo(request.user.organization, request.user, None)
        return Response(WebsiteSerializer(website).data)


class _ListRowViewSet(TenantViewSet, mixins.UpdateModelMixin):
    """Shared by categories and items: create, edit, delete and move one row."""

    required_permissions = {
        action: PERMISSION for action in ("create", "update", "partial_update", "destroy", "move")
    }

    def _move(self, move_fn) -> Response:
        row = self.get_object()  # another press's id -> 404
        serializer = MoveSerializer(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        move_fn(self.org, self.request.user, row.pk, serializer.validated_data["direction"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class WebsiteCategoryViewSet(_ListRowViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        category = services.add_category(
            self.org, request.user, name_en=data["name_en"], name_bn=data.get("name_bn", "")
        )
        return Response(self.get_serializer(category).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, pk=None):
        services.delete_category(self.org, request.user, self.get_object().pk)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        return self._move(services.move_category)


class WebsiteItemViewSet(_ListRowViewSet):
    queryset = Item.objects.all()
    serializer_class = ItemSerializer
    required_permissions = {**_ListRowViewSet.required_permissions, "photo": PERMISSION}

    def create(self, request):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        category_id = data.get("category_id")
        if category_id is not None:
            # Another press's category -> 404, like every other id.
            get_object_or_404(Category, organization=self.org, pk=category_id)
        item = services.add_item(
            self.org,
            request.user,
            kind=data["kind"],
            category_id=category_id,
            name_en=data["name_en"],
            name_bn=data.get("name_bn", ""),
            fit=data.get("fit", "cover"),
            white_background=data.get("white_background", False),
        )
        return Response(self.get_serializer(item).data, status=status.HTTP_201_CREATED)

    def destroy(self, request, pk=None):
        services.delete_item(self.org, request.user, self.get_object().pk)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def move(self, request, pk=None):
        return self._move(services.move_item)

    @action(detail=True, methods=["post", "delete"])
    def photo(self, request, pk=None):
        """POST a photo (multipart `image`) in place of the current one, or DELETE it."""
        pk = self.get_object().pk
        if request.method == "DELETE":
            item = services.remove_item_photo(self.org, request.user, pk)
        else:
            serializer = PhotoSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            item = services.set_item_photo(
                self.org, request.user, pk, serializer.validated_data["image"]
            )
        return Response(ItemSerializer(item).data)
