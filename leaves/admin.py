from django.contrib import admin

from .models import LeaveApplication


@admin.register(LeaveApplication)
class LeaveApplicationAdmin(admin.ModelAdmin):
    list_display = ("employee", "leave_type", "start_date", "end_date", "total_days", "status", "reviewed_by")
    list_filter = ("status", "leave_type")
    search_fields = ("employee__employee_code", "employee__first_name", "employee__last_name", "reason")
