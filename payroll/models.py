"""Models for the payroll app: salaries, bonuses, deductions, and payment tracking."""
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models


class PayrollEntry(models.Model):
    """Persistent monthly payroll entry per employee with bonus & deduction controls."""

    class Status(models.TextChoices):
        DRAFT = "Draft", "Draft"
        PROCESSED = "Processed", "Processed"
        PAID = "Paid", "Paid"

    employee = models.ForeignKey(
        "employees.Employee",
        on_delete=models.CASCADE,
        related_name="payroll_entries",
    )
    pay_period = models.CharField(
        max_length=7,
        db_index=True,
        help_text="Pay period in YYYY-MM format (e.g., 2026-12).",
    )
    base_salary = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    bonus = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    deductions = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=Decimal("0.00"),
        validators=[MinValueValidator(Decimal("0.00"))],
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    paid_date = models.DateField(null=True, blank=True)
    notes = models.CharField(max_length=255, blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "payroll_entries"
        ordering = ["-pay_period", "employee__employee_code"]
        constraints = [
            models.UniqueConstraint(
                fields=["employee", "pay_period"],
                name="uniq_payroll_employee_period",
            )
        ]

    def __str__(self) -> str:
        return f"{self.employee.employee_code} · {self.pay_period} (${self.net_pay})"

    @property
    def gross_pay(self) -> Decimal:
        return (self.base_salary or Decimal("0.00")) + (self.bonus or Decimal("0.00"))

    @property
    def net_pay(self) -> Decimal:
        return self.gross_pay - (self.deductions or Decimal("0.00"))

    def clean(self) -> None:
        super().clean()
        if (self.deductions or Decimal("0.00")) > self.gross_pay:
            raise ValidationError(
                {"deductions": "Deductions cannot exceed base salary plus bonus."}
            )
