from django.urls import path

from . import views

app_name = "payroll"

urlpatterns = [
    path("", views.api_payroll, name="api_payroll"),
    path("generate/", views.api_payroll_generate, name="api_payroll_generate"),
    path("export/", views.export_payroll_csv, name="payroll_export"),
    path("<int:pk>/", views.api_payroll_detail, name="api_payroll_detail"),
]
