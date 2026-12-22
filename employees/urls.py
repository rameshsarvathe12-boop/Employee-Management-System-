"""URL routes for core employees, departments, attendance, analytics & SPA."""
from django.urls import path, re_path

from . import views

app_name = "employees"

urlpatterns = [
    # CSV export
    path("employees/export/", views.export_employees_csv, name="employee_export"),
    # Core REST JSON API
    path("api/setup/", views.api_setup, name="api_setup"),
    path("api/stats/", views.api_stats, name="api_stats"),
    path("api/departments/", views.api_departments, name="api_departments"),
    path("api/departments/<int:pk>/", views.api_department_detail, name="api_department_detail"),
    path("api/departments/<int:pk>/assign/", views.api_department_assign, name="api_department_assign"),
    path("api/employees/", views.api_employees, name="api_employees"),
    path("api/employees/<int:pk>/", views.api_employee_detail, name="api_employee_detail"),
    path("api/attendance/", views.api_attendance, name="api_attendance"),
    path("api/attendance/bulk/", views.api_attendance_bulk, name="api_attendance_bulk"),
    path("api/attendance/<int:pk>/", views.api_attendance_detail, name="api_attendance_detail"),
    # React SPA routes
    path("", views.spa_index, name="dashboard"),
    re_path(
        r"^(?P<resource>(employees|departments|attendance|leaves|payroll|analytics|offices|accounts)(/.*)?)$",
        views.spa_index,
        name="spa_route",
    ),
]
