"""Automated test suite covering accounts, employees, departments, attendance, leaves, and payroll."""
import json
from datetime import date, time, timedelta
from decimal import Decimal

from django.contrib.auth.models import User
from django.test import Client, TestCase
from django.urls import reverse

from accounts.models import UserProfile
from employees.models import AttendanceRecord, Department, Employee
from leaves.models import LeaveApplication
from payroll.models import PayrollEntry


class FullSuiteTests(TestCase):
    def setUp(self):
        self.client = Client()
        self.eng = Department.objects.create(name="Engineering", code="ENG", description="Core eng")
        self.hr = Department.objects.create(name="HR", code="HR", description="People")
        self.emp = Employee.objects.create(
            employee_code="EMP-1001",
            first_name="Aarav",
            last_name="Mehta",
            email="aarav@apexworkforce.example",
            phone="+91 98765 11001",
            department=self.eng,
            job_title="Tech Lead",
            employment_type="Full-Time",
            salary=Decimal("120000.00"),
            hire_date=date(2020, 6, 1),
            status="Active",
        )

    def test_accounts_register_login_logout_and_roles(self):
        # Register new HR Manager
        reg = self.client.post(
            reverse("accounts:api_register"),
            data=json.dumps({
                "username": "maya_hr",
                "email": "maya@apexworkforce.example",
                "first_name": "Maya",
                "last_name": "Roy",
                "role": "HR Manager",
                "department": self.hr.id,
                "password": "StrongPassword!123",
                "confirm_password": "StrongPassword!123",
            }),
            content_type="application/json",
        )
        self.assertEqual(reg.status_code, 201, reg.content)
        uid = reg.json()["user"]["id"]
        self.assertEqual(reg.json()["user"]["role"], "HR Manager")

        # Me endpoint returns authenticated user
        me = self.client.get(reverse("accounts:api_me"))
        self.assertTrue(me.json()["authenticated"])

        # Logout
        out = self.client.post(reverse("accounts:api_logout"))
        self.assertEqual(out.status_code, 200)
        self.assertFalse(self.client.get(reverse("accounts:api_me")).json()["authenticated"])

        # Login with email
        login_resp = self.client.post(
            reverse("accounts:api_login"),
            data=json.dumps({"username": "maya@apexworkforce.example", "password": "StrongPassword!123"}),
            content_type="application/json",
        )
        self.assertEqual(login_resp.status_code, 200)

        # Update role to Admin
        role_resp = self.client.patch(
            reverse("accounts:api_user_detail", args=[uid]),
            data=json.dumps({"role": "Admin"}),
            content_type="application/json",
        )
        self.assertEqual(role_resp.status_code, 200)
        self.assertEqual(role_resp.json()["user"]["role"], "Admin")
        self.assertTrue(User.objects.get(pk=uid).is_staff)
        self.assertEqual(UserProfile.objects.get(user_id=uid).role, "Admin")

    def test_payroll_generate_update_bonus_deductions_and_export(self):
        gen = self.client.post(
            reverse("payroll:api_payroll_generate"),
            data=json.dumps({"pay_period": "2026-12"}),
            content_type="application/json",
        )
        self.assertEqual(gen.status_code, 200)
        self.assertEqual(gen.json()["created"], 1)

        entry = PayrollEntry.objects.get(employee=self.emp, pay_period="2026-12")
        # Update bonus & deductions
        upd = self.client.patch(
            reverse("payroll:api_payroll_detail", args=[entry.pk]),
            data=json.dumps({"bonus": "1500.00", "deductions": "1000.00", "status": "Paid"}),
            content_type="application/json",
        )
        self.assertEqual(upd.status_code, 200)
        self.assertEqual(upd.json()["bonus"], 1500.0)
        self.assertEqual(upd.json()["deductions"], 1000.0)
        self.assertEqual(upd.json()["net_pay"], 10500.0)
        self.assertEqual(upd.json()["status"], "Paid")

        # Reject deductions > base + bonus
        bad = self.client.patch(
            reverse("payroll:api_payroll_detail", args=[entry.pk]),
            data=json.dumps({"deductions": "999999.00"}),
            content_type="application/json",
        )
        self.assertEqual(bad.status_code, 400)

        csv_resp = self.client.get(reverse("payroll:payroll_export"), {"period": "2026-12"})
        self.assertEqual(csv_resp.status_code, 200)
        self.assertIn("text/csv", csv_resp["Content-Type"])

    def test_leaves_apply_approve_reject_and_stats(self):
        # Reject end_date < start_date
        bad = self.client.post(
            reverse("leaves:api_leaves"),
            data=json.dumps({
                "employee": self.emp.id,
                "leave_type": "Annual",
                "start_date": "2026-12-20",
                "end_date": "2026-12-18",
            }),
            content_type="application/json",
        )
        self.assertEqual(bad.status_code, 400)

        created = self.client.post(
            reverse("leaves:api_leaves"),
            data=json.dumps({
                "employee": self.emp.id,
                "leave_type": "Sick",
                "start_date": "2026-12-20",
                "end_date": "2026-12-22",
                "reason": "Fever",
            }),
            content_type="application/json",
        )
        self.assertEqual(created.status_code, 201)
        lid = created.json()["id"]
        self.assertEqual(created.json()["total_days"], 3)

        approved = self.client.patch(
            reverse("leaves:api_leave_detail", args=[lid]),
            data=json.dumps({"status": "Approved", "reviewer_note": "Get well soon"}),
            content_type="application/json",
        )
        self.assertEqual(approved.status_code, 200)
        self.assertEqual(approved.json()["status"], "Approved")
        self.assertEqual(LeaveApplication.objects.filter(status="Approved").count(), 1)

    def test_attendance_working_hours_and_department_assign(self):
        AttendanceRecord.objects.create(
            employee=self.emp,
            date=date.today(),
            status="Present",
            check_in=time(9, 0),
            check_out=time(17, 30),
        )
        att = self.client.get(reverse("employees:api_attendance"), {"date": date.today().isoformat()})
        self.assertEqual(att.status_code, 200)
        self.assertEqual(att.json()["results"][0]["working_hours"], 8.5)
        self.assertEqual(att.json()["summary"]["total_hours"], 8.5)

        assign = self.client.post(
            reverse("employees:api_department_assign", args=[self.hr.id]),
            data=json.dumps({"employee": self.emp.id, "job_title": "People Tech Lead"}),
            content_type="application/json",
        )
        self.assertEqual(assign.status_code, 200)
        self.emp.refresh_from_db()
        self.assertEqual(self.emp.department_id, self.hr.id)
        self.assertEqual(self.emp.job_title, "People Tech Lead")

    def test_all_spa_routes_load(self):
        for route in ["/", "/employees", "/departments", "/attendance", "/leaves", "/payroll", "/analytics", "/accounts", "/offices"]:
            resp = self.client.get(route)
            self.assertEqual(resp.status_code, 200, route)
