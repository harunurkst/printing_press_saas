from rest_framework.routers import SimpleRouter

from finance import views

router = SimpleRouter()
router.register("finance-categories", views.CategoryViewSet, basename="finance-category")
router.register("expenses", views.ExpenseViewSet, basename="expense")
router.register("incomes", views.IncomeViewSet, basename="income")
router.register("reports", views.ReportViewSet, basename="report")

urlpatterns = router.urls
