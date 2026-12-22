"""Models for the leaves app: apply for leave and approve/reject workflow."""
from django.core.exceptions import ValidationError
from django.db import models


class LeaveApplication(models.Model):
    """Employee leave application with approval status and reviewer comment."""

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
        "employees.Employee",
        on_delete=models.CASCADE,
        related_name="leave_applications",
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
    reviewer_note = models.CharField(max_length=255, blank=True, default="")
    reviewed_by = models.CharField(max_length=100, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "leave_applications"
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
