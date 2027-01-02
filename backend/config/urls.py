from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("core.urls")),
    path("api/v1/", include("invoicing.urls")),
    path("api/v1/", include("finance.urls")),
    path("api/v1/", include("inventory.urls")),
    path("api/v1/", include("website.urls")),
    # Uploaded photos in development; in production nginx serves /media/ (static() is a no-op).
    *static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT),
]
