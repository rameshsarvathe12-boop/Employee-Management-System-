"""Django admin configuration for all EMS models."""
from django.contrib import admin

from .models import AttendanceRecord, Department, Employee, LeaveRequest


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "employee_count", "created_at")
    search_fields = ("name", "code")
    ordering = ("name",)

    @admin.display(description="Employees")
    def employee_count(self, obj: Department) -> int:
        return obj.employees.count()


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):
    list_display = (
        "employee_code",
        "full_name",
        "email",
        "department",
        "job_title",
        "employment_type",
        "salary",
        "status",
        "hire_date",
    )
    list_filter = ("department", "status", "employment_type")
    search_fields = ("employee_code", "first_name", "last_name", "email", "job_title")
    ordering = ("employee_code",)
    readonly_fields = ("created_at", "updated_at")


@admin.register(AttendanceRecord)
class AttendanceRecordAdmin(admin.ModelAdmin):
    list_display = ("employee", "date", "status", "check_in", "check_out", "notes")
    list_filter = ("status", "date")
    search_fields = ("employee__employee_code", "employee__first_name", "employee__last_name")
    ordering = ("-date", "employee__employee_code")


@admin.register(LeaveRequest)
class LeaveRequestAdmin(admin.ModelAdmin):
    list_display = ("employee", "leave_type", "start_date", "end_date", "total_days", "status")
    list_filter = ("status", "leave_type")
    search_fields = ("employee__employee_code", "employee__first_name", "employee__last_name")
    ordering = ("-created_at",)
