from rest_framework.routers import SimpleRouter

from invoicing import views

router = SimpleRouter()
router.register("sections", views.SectionViewSet, basename="section")
router.register("customers", views.CustomerViewSet, basename="customer")
router.register("invoices", views.InvoiceViewSet, basename="invoice")

urlpatterns = router.urls
