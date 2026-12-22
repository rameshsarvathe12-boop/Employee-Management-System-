from django.contrib import admin

from .models import PayrollEntry


@admin.register(PayrollEntry)
class PayrollEntryAdmin(admin.ModelAdmin):
    list_display = ("employee", "pay_period", "base_salary", "bonus", "deductions", "net_pay", "status", "paid_date")
    list_filter = ("pay_period", "status")
    search_fields = ("employee__employee_code", "employee__first_name", "employee__last_name")
