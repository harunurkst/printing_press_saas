from django.urls import path
from rest_framework.routers import SimpleRouter

from website import views

router = SimpleRouter()
router.register("website/categories", views.WebsiteCategoryViewSet, basename="website-category")
router.register("website/items", views.WebsiteItemViewSet, basename="website-item")

urlpatterns = [
    path("site/", views.PublicSiteView.as_view()),
    path("website/", views.WebsiteView.as_view()),
    path("website/logo/", views.WebsiteLogoView.as_view()),
    *router.urls,
]
