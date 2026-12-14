from django.urls import get_resolver
from rest_framework.viewsets import ViewSetMixin

from core.views import TenantViewSet


def _routed_viewsets():
    seen = set()

    def walk(patterns):
        for p in patterns:
            if hasattr(p, "url_patterns"):
                walk(p.url_patterns)
            else:
                cls = getattr(p.callback, "cls", None)
                if cls and issubclass(cls, ViewSetMixin):
                    seen.add(cls)

    walk(get_resolver().url_patterns)
    return seen


def test_tenant_viewsets_scope_writes_before_drf_mixins():
    """TenantViewSet.perform_create must win over DRF's mixins (sets organization)."""
    tenant_viewsets = [c for c in _routed_viewsets() if issubclass(c, TenantViewSet)]
    assert tenant_viewsets
    for cls in tenant_viewsets:
        owner = next(k for k in cls.__mro__ if "perform_create" in k.__dict__)
        assert issubclass(owner, TenantViewSet), f"{cls.__name__}: put TenantViewSet first"


def test_every_viewset_is_a_tenant_viewset():
    assert all(issubclass(c, TenantViewSet) for c in _routed_viewsets())
