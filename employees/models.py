"""
Database models for the Employee Management System.

Defines Department, Employee, AttendanceRecord, and LeaveRequest with strict
validators, foreign-key protection, database indexes, and CHECK constraints
compatible with both MySQL 8+ and SQLite.
"""
from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import (
    EmailValidator,
    MaxValueValidator,
    MinLengthValidator,
    MinValueValidator,
    RegexValidator,
)
from django.db import models

employee_code_validator = RegexValidator(
    regex=r"^EMP-\d{4,6}$",
    message="Employee ID must follow the format EMP-XXXX (e.g., EMP-1001).",
)

phone_validator = RegexValidator(
    regex=r"^\+?[0-9\-\s()]{7,20}$",
    message="Enter a valid phone number (7 to 20 digits, optional +, spaces, or hyphens).",
)

name_validator = RegexValidator(
    regex=r"^[A-Za-z][A-Za-z\s.'-]*$",
    message="Names may only contain letters, spaces, apostrophes, periods, and hyphens.",
)


def validate_not_future_date(value: date) -> None:
    if value and value > date.today():
        raise ValidationError("Date cannot be in the future.")


def validate_minimum_age(value: date) -> None:
    if not value:
        return
    today = date.today()
    age = today.year - value.year - ((today.month, today.day) < (value.month, value.day))
    if age < 18:
        raise ValidationError("Employee must be at least 18 years old.")
    if age > 100:
        raise ValidationError("Please enter a realistic date of birth.")


class Department(models.Model):
    """Organizational department owning one or more employees."""

    name = models.CharField(
        max_length=80,
        unique=True,
        validators=[MinLengthValidator(2)],
        help_text="Unique department name (e.g., Engineering, Finance).",
    )
    code = models.CharField(
        max_length=10,
        unique=True,
        validators=[
            RegexValidator(
                regex=r"^[A-Z]{2,10}$",
                message="Department code must be 2 to 10 uppercase letters.",
            )
        ],
        help_text="Short uppercase identifier (e.g., ENG, FIN, HR).",
    )
    description = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "departments"
        ordering = ["name"]

    def __str__(self) -> str:
        return f"{self.name} ({self.code})"

    def clean(self) -> None:
        super().clean()
        if self.name:
            self.name = self.name.strip()
        if self.code:
            self.code = self.code.strip().upper()


class Employee(models.Model):
    """Core employee record with comprehensive validation and audit timestamps."""

    class Status(models.TextChoices):
        ACTIVE = "Active", "Active"
        ON_LEAVE = "On Leave", "On Leave"
        INACTIVE = "Inactive", "Inactive"

    class EmploymentType(models.TextChoices):
        FULL_TIME = "Full-Time", "Full-Time"
        PART_TIME = "Part-Time", "Part-Time"
        CONTRACT = "Contract", "Contract"
        INTERN = "Intern", "Intern"

    employee_code = models.CharField(
        max_length=12,
        unique=True,
        validators=[employee_code_validator],
        help_text="Unique company ID in format EMP-1001.",
    )
    first_name = models.CharField(
        max_length=60,
        validators=[MinLengthValidator(2), name_validator],
    )
    last_name = models.CharField(
        max_length=60,
        validators=[MinLengthValidator(1), name_validator],
    )
    email = models.EmailField(
        max_length=120,
        unique=True,
        validators=[EmailValidator(message="Please enter a valid email address.")],
    )
    phone = models.CharField(
        max_length=20,
        validators=[phone_validator],
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.PROTECT,
        related_name="employees",
        help_text="Department the employee belongs to.",
    )
    job_title = models.CharField(
        max_length=100,
        validators=[MinLengthValidator(2)],
    )
    employment_type = models.CharField(
        max_length=20,
        choices=EmploymentType.choices,
        default=EmploymentType.FULL_TIME,
    )
    salary = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[
            MinValueValidator(Decimal("1000.00"), message="Salary must be at least 1,000.00."),
            MaxValueValidator(Decimal("10000000.00"), message="Salary cannot exceed 10,000,000.00."),
        ],
    )
    date_of_birth = models.DateField(
        null=True,
        blank=True,
        validators=[validate_minimum_age],
    )
    hire_date = models.DateField(
        validators=[validate_not_future_date],
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    address = models.TextField(blank=True, default="")
    emergency_contact = models.CharField(
        max_length=100,
        blank=True,
        default="",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "employees"
        ordering = ["-created_at", "employee_code"]
        indexes = [
            models.Index(fields=["last_name", "first_name"], name="idx_emp_name"),
            models.Index(fields=["department", "status"], name="idx_emp_dept_status"),
            models.Index(fields=["hire_date"], name="idx_emp_hire_date"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(salary__gte=Decimal("1000.00")),
                name="chk_employee_salary_min",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.employee_code} - {self.full_name}"

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    @property
    def initials(self) -> str:
        first = self.first_name[:1].upper() if self.first_name else ""
        last = self.last_name[:1].upper() if self.last_name else ""
        return f"{first}{last}" or "EM"

    @property
    def tenure_label(self) -> str:
        if not self.hire_date:
            return "—"
        today = date.today()
        months = (today.year - self.hire_date.year) * 12 + (today.month - self.hire_date.month)
        if today.day < self.hire_date.day:
            months -= 1
        if months < 0:
            return "Upcoming"
        years, rem_months = divmod(months, 12)
        if years == 0:
            return f"{rem_months} mo" if rem_months > 0 else "< 1 mo"
        if rem_months == 0:
            return f"{years} yr" if years == 1 else f"{years} yrs"
        return f"{years}y {rem_months}m"

    def clean(self) -> None:
        super().clean()
        if self.employee_code:
            self.employee_code = self.employee_code.strip().upper()
        if self.first_name:
            self.first_name = " ".join(self.first_name.split())
        if self.last_name:
            self.last_name = " ".join(self.last_name.split())
        if self.email:
            self.email = self.email.strip().lower()
        if self.job_title:
            self.job_title = " ".join(self.job_title.split())
        if self.phone:
            self.phone = self.phone.strip()

        if self.date_of_birth and self.hire_date:
            if self.hire_date <= self.date_of_birth:
                raise ValidationError(
                    {"hire_date": "Hire date must be after the employee's date of birth."}
                )
            age_at_hire = (
                self.hire_date.year
                - self.date_of_birth.year
                - (
                    (self.hire_date.month, self.hire_date.day)
                    < (self.date_of_birth.month, self.date_of_birth.day)
                )
            )
            if age_at_hire < 18:
                raise ValidationError(
                    {"hire_date": "Employee must have been at least 18 years old on the hire date."}
                )


class AttendanceRecord(models.Model):
    """Daily attendance log for each employee."""

    class Status(models.TextChoices):
        PRESENT = "Present", "Present"
        REMOTE = "Remote", "Remote"
        LATE = "Late", "Late"
        HALF_DAY = "Half Day", "Half Day"
        ABSENT = "Absent", "Absent"

    employee = models.ForeignKey(
        Employee,
        on_delete=models.CASCADE,
        related_name="attendance_records",
    )
    date = models.DateField(default=date.today, db_index=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PRESENT,
    )
    check_in = models.TimeField(null=True, blank=True)
    check_out = models.TimeField(null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "attendance_records"
        ordering = ["-date", "employee__employee_code"]
        constraints = [
            models.UniqueConstraint(
                fields=["employee", "date"],
                name="uniq_employee_attendance_date",
            )
        ]

    def __str__(self) -> str:
        return f"{self.employee.employee_code} · {self.date} ({self.status})"

    def clean(self) -> None:
        super().clean()
        if self.check_in and self.check_out and self.check_out <= self.check_in:
            raise ValidationError(
                {"check_out": "Check-out time must be later than check-in time."}
            )


class LeaveRequest(models.Model):
    """Employee time-off / leave request with approval workflow."""

    class LeaveType(models.TextChoices):
        ANNUAL = "Annual", "Annual"
        SICK = "Sick", "Sick"
        CASUAL = "Casual", "Casual"
        PARENTAL = "Parental", "Parental"
        UNPAID = "Unpaid", "Unpaid"

    class Status(models.TextChoices):
        PENDING = "Pending", "Pending"
        APPROVED = "Approved", "Approved"
        REJECTED = "Rejected", "Rejected"

    employee = models.ForeignKey(
        Employee,
        on_delete=models.CASCADE,
        related_name="leave_requests",
    )
    leave_type = models.CharField(
        max_length=20,
        choices=LeaveType.choices,
        default=LeaveType.ANNUAL,
    )
    start_date = models.DateField()
    end_date = models.DateField()
    reason = models.TextField(blank=True, default="")
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "leave_requests"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.employee.employee_code} · {self.leave_type} ({self.status})"

    @property
    def total_days(self) -> int:
        if not self.start_date or not self.end_date:
            return 0
        return max((self.end_date - self.start_date).days + 1, 0)

    def clean(self) -> None:
        super().clean()
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValidationError(
                {"end_date": "End date cannot be earlier than start date."}
            )
