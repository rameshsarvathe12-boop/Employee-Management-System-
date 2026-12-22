"""Django forms with strict client-friendly attributes and server-side validation."""
import re
from datetime import date
from decimal import Decimal

from django import forms
from django.core.exceptions import ValidationError

from .models import AttendanceRecord, Department, Employee, LeaveRequest


class DepartmentForm(forms.ModelForm):
    """Form for creating departments with normalized uppercase code validation."""

    class Meta:
        model = Department
        fields = ["name", "code", "description"]

    def clean_name(self) -> str:
        name = " ".join((self.cleaned_data.get("name") or "").split())
        if len(name) < 2:
            raise ValidationError("Department name must be at least 2 characters.")
        qs = Department.objects.filter(name__iexact=name)
        if self.instance.pk:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise ValidationError("A department with this name already exists.")
        return name

    def clean_code(self) -> str:
        code = (self.cleaned_data.get("code") or "").strip().upper()
        if not re.fullmatch(r"[A-Z]{2,10}", code):
            raise ValidationError("Department code must be 2 to 10 uppercase letters only.")
        qs = Department.objects.filter(code__iexact=code)
        if self.instance.pk:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise ValidationError("A department with this code already exists.")
        return code


class EmployeeForm(forms.ModelForm):
    """Form for creating and updating Employee records with full validation."""

    class Meta:
        model = Employee
        fields = [
            "employee_code",
            "first_name",
            "last_name",
            "email",
            "phone",
            "department",
            "job_title",
            "employment_type",
            "salary",
            "date_of_birth",
            "hire_date",
            "status",
            "emergency_contact",
            "address",
        ]

    def clean_employee_code(self) -> str:
        code = (self.cleaned_data.get("employee_code") or "").strip().upper()
        if not re.fullmatch(r"EMP-\d{4,6}", code):
            raise ValidationError("Employee ID must match the format EMP-XXXX (4 to 6 digits).")
        qs = Employee.objects.filter(employee_code__iexact=code)
        if self.instance.pk:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise ValidationError(f"Employee ID '{code}' is already assigned to another employee.")
        return code

    def clean_email(self) -> str:
        email = (self.cleaned_data.get("email") or "").strip().lower()
        qs = Employee.objects.filter(email__iexact=email)
        if self.instance.pk:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise ValidationError("An employee with this email address already exists.")
        return email

    def clean_phone(self) -> str:
        phone = (self.cleaned_data.get("phone") or "").strip()
        digits = re.sub(r"\D", "", phone)
        if len(digits) < 7 or len(digits) > 15:
            raise ValidationError("Phone number must contain between 7 and 15 digits.")
        return phone

    def clean_salary(self) -> Decimal:
        salary = self.cleaned_data.get("salary")
        if salary is None:
            raise ValidationError("Salary is required.")
        if salary < Decimal("1000.00"):
            raise ValidationError("Salary must be at least 1,000.00.")
        if salary > Decimal("10000000.00"):
            raise ValidationError("Salary cannot exceed 10,000,000.00.")
        return salary

    def clean_hire_date(self) -> date:
        hire_date = self.cleaned_data.get("hire_date")
        if hire_date and hire_date > date.today():
            raise ValidationError("Hire date cannot be in the future.")
        return hire_date


class AttendanceForm(forms.ModelForm):
    class Meta:
        model = AttendanceRecord
        fields = ["employee", "date", "status", "check_in", "check_out", "notes"]


class LeaveRequestForm(forms.ModelForm):
    class Meta:
        model = LeaveRequest
        fields = ["employee", "leave_type", "start_date", "end_date", "reason", "status"]
