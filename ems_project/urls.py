"""Root URL configuration for Employee Management System."""
from pathlib import Path

from django.conf import settings
from django.contrib import admin
from django.urls import include, path, re_path
from django.views.static import serve

FRONTEND_DIST = Path(settings.BASE_DIR) / "frontend" / "dist"

urlpatterns = [
    path("admin/", admin.site.urls),
    # Dedicated Django app REST APIs
    path("api/accounts/", include("accounts.urls")),
    path("api/payroll/", include("payroll.urls")),
    path("api/leaves/", include("leaves.urls")),
    # Serve built Vite/React assets directly (single-URL convenience)
    re_path(
        r"^assets/(?P<path>.*)$",
        serve,
        {"document_root": FRONTEND_DIST / "assets"},
    ),
    path("", include("employees.urls")),
]

handler400 = "employees.views.error_400"
handler403 = "employees.views.error_403"
handler404 = "employees.views.error_404"
handler500 = "employees.views.error_500"
