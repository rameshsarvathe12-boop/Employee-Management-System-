"""User profile & role management model for the accounts app."""
from django.contrib.auth.models import User
from django.db import models


class UserProfile(models.Model):
    """Extends Django's built-in User with an organizational role and metadata."""

    class Role(models.TextChoices):
        ADMIN = "Admin", "Admin"
        HR_MANAGER = "HR Manager", "HR Manager"
        EMPLOYEE = "Employee", "Employee"

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="profile")
    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.EMPLOYEE,
        db_index=True,
    )
    phone = models.CharField(max_length=20, blank=True, default="")
    title = models.CharField(max_length=80, blank=True, default="")
    department = models.ForeignKey(
        "employees.Department",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="account_profiles",
    )
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "account_profiles"
        ordering = ["user__username"]

    def __str__(self) -> str:
        return f"{self.user.username} ({self.role})"
