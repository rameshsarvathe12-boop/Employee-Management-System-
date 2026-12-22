"""Seed demo user accounts, payroll entries, and leave applications (idempotent)."""
from datetime import date, timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.core.management.base import BaseCommand

from accounts.models import UserProfile
from employees.models import Department, Employee
from leaves.models import LeaveApplication
from payroll.models import PayrollEntry


class Command(BaseCommand):
    help = "Seed demo accounts (admin, hr, employee), payroll entries, and leave applications."

    def handle(self, *args, **options):
        # 1. Demo User Accounts & Roles
        demo_users = [
            ("admin", "admin@apexworkforce.example", "Admin@123", "Aarav", "Mehta", "Admin", "ENG", "VP of Engineering", "+91 98765 11001"),
            ("hr", "hr@apexworkforce.example", "Hr@12345", "Ananya", "Nair", "HR Manager", "HR", "HR Business Partner", "+91 98765 11004"),
            ("employee", "employee@apexworkforce.example", "Emp@12345", "Priya", "Sharma", "Employee", "ENG", "Senior Backend Developer", "+91 98765 11002"),
        ]
        users_created = 0
        for uname, email, pwd, fn, ln, role, dcode, title, phone in demo_users:
            user, created = User.objects.get_or_create(
                username=uname,
                defaults={
                    "email": email,
                    "first_name": fn,
                    "last_name": ln,
                    "is_staff": role == "Admin",
                    "is_superuser": role == "Admin",
                },
            )
            if created:
                user.set_password(pwd)
                user.save()
                users_created += 1
            dept = Department.objects.filter(code=dcode).first()
            UserProfile.objects.get_or_create(
                user=user,
                defaults={"role": role, "department": dept, "title": title, "phone": phone},
            )

        # 2. Payroll Entries (current & previous month)
        today = date.today()
        cur_period = today.strftime("%Y-%m")
        prev_month_end = today.replace(day=1) - timedelta(days=1)
        prev_period = prev_month_end.strftime("%Y-%m")

        payroll_created = 0
        employees = list(Employee.objects.order_by("employee_code"))
        for idx, emp in enumerate(employees):
            base = (emp.salary / Decimal("12")).quantize(Decimal("0.01"))
            # Previous month (all Paid)
            _, c1 = PayrollEntry.objects.get_or_create(
                employee=emp,
                pay_period=prev_period,
                defaults={
                    "base_salary": base,
                    "bonus": Decimal("500.00") if idx % 2 == 0 else Decimal("250.00"),
                    "deductions": (base * Decimal("0.15")).quantize(Decimal("0.01")),
                    "status": PayrollEntry.Status.PAID,
                    "paid_date": prev_month_end,
                    "notes": "Monthly salary & performance bonus",
                },
            )
            if c1:
                payroll_created += 1

            # Current month (mix of Processed, Draft, Paid)
            cur_status = (
                PayrollEntry.Status.PAID
                if idx < 3
                else (PayrollEntry.Status.PROCESSED if idx < 7 else PayrollEntry.Status.DRAFT)
            )
            _, c2 = PayrollEntry.objects.get_or_create(
                employee=emp,
                pay_period=cur_period,
                defaults={
                    "base_salary": base,
                    "bonus": Decimal("1000.00") if idx in (0, 2, 5) else Decimal("0.00"),
                    "deductions": (base * Decimal("0.16")).quantize(Decimal("0.01")),
                    "status": cur_status,
                    "paid_date": today if cur_status == PayrollEntry.Status.PAID else None,
                    "notes": "Q4 year-end cycle" if idx in (0, 2, 5) else "Regular monthly payout",
                },
            )
            if c2:
                payroll_created += 1

        # 3. Leave Applications
        leaves_created = 0
        leave_seeds = [
            ("EMP-1004", "Annual", today - timedelta(days=2), today + timedelta(days=3), "Family vacation in Goa", "Approved", "Enjoy your trip!", "Ananya Nair"),
            ("EMP-1002", "Sick", today + timedelta(days=1), today + timedelta(days=2), "Dental surgery recovery", "Pending", "", ""),
            ("EMP-1006", "Casual", today + timedelta(days=5), today + timedelta(days=5), "Personal errand", "Pending", "", ""),
            ("EMP-1009", "Annual", today + timedelta(days=12), today + timedelta(days=15), "University convocation", "Pending", "", ""),
            ("EMP-1003", "Casual", today - timedelta(days=10), today - timedelta(days=9), "Home relocation", "Approved", "Approved by HR", "Aarav Mehta"),
            ("EMP-1007", "Unpaid", today - timedelta(days=14), today - timedelta(days=13), "Conference travel", "Rejected", "Sprint release overlap", "Aarav Mehta"),
        ]
        for code, ltype, sdate, edate, reason, lstatus, note, reviewer in leave_seeds:
            emp = Employee.objects.filter(employee_code=code).first()
            if emp and not LeaveApplication.objects.filter(
                employee=emp, start_date=sdate, leave_type=ltype
            ).exists():
                LeaveApplication.objects.create(
                    employee=emp,
                    leave_type=ltype,
                    start_date=sdate,
                    end_date=edate,
                    reason=reason,
                    status=lstatus,
                    reviewer_note=note,
                    reviewed_by=reviewer,
                )
                leaves_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Module seed complete: {users_created} accounts, "
                f"{payroll_created} payroll entries, {leaves_created} leave applications."
            )
        )
