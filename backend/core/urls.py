from django.urls import path
from rest_framework.routers import SimpleRouter

from core import views

router = SimpleRouter()
router.register("activity", views.ActivityViewSet, basename="activity")
router.register("backup-email", views.BackupEmailViewSet, basename="backup-email")
router.register("roles", views.RoleViewSet, basename="role")
router.register("users", views.UserViewSet, basename="user")

urlpatterns = [
    path("auth/csrf/", views.CsrfView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("organization/", views.OrganizationView.as_view()),
    *router.urls,
]
