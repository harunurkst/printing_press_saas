from rest_framework.routers import SimpleRouter

from inventory import views

router = SimpleRouter()
router.register("stock-items", views.StockItemViewSet, basename="stock-item")
router.register("stock-movements", views.StockMovementViewSet, basename="stock-movement")

urlpatterns = router.urls
