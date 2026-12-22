"""Management command to seed departments, employees, attendance, and leave requests."""
from datetime import date, time, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand

from employees.models import AttendanceRecord, Department, Employee, LeaveRequest


SAMPLE_DEPARTMENTS = [
    ("ENG", "Engineering", "Software development, architecture, and platform reliability."),
    ("PRD", "Product", "Product strategy, UX research, and roadmap execution."),
    ("HR", "Human Resources", "Talent acquisition, onboarding, and employee culture."),
    ("FIN", "Finance", "Accounting, payroll, budgeting, and compliance."),
    ("MKT", "Marketing", "Brand communications, growth, and demand generation."),
    ("OPS", "Operations", "Business operations, vendor management, and facilities."),
]

SAMPLE_EMPLOYEES = [
    {
        "employee_code": "EMP-1001",
        "first_name": "Aarav",
        "last_name": "Mehta",
        "email": "aarav.mehta@apexworkforce.com",
        "phone": "+91 98765 11001",
        "dept_code": "ENG",
        "job_title": "Principal Software Engineer",
        "employment_type": "Full-Time",
        "salary": Decimal("145000.00"),
        "date_of_birth": date(1990, 4, 15),
        "hire_date": date(2020, 6, 1),
        "status": "Active",
        "emergency_contact": "Neha Mehta (+91 98765 11099)",
        "address": "42 Residency Road, Bengaluru, KA 560025",
    },
    {
        "employee_code": "EMP-1002",
        "first_name": "Priya",
        "last_name": "Sharma",
        "email": "priya.sharma@apexworkforce.com",
        "phone": "+91 98765 11002",
        "dept_code": "ENG",
        "job_title": "Senior Backend Developer",
        "employment_type": "Full-Time",
        "salary": Decimal("118000.00"),
        "date_of_birth": date(1993, 9, 22),
        "hire_date": date(2021, 9, 13),
        "status": "Active",
        "emergency_contact": "Rajesh Sharma (+91 98765 11088)",
        "address": "18 Indiranagar 100ft Rd, Bengaluru, KA 560038",
    },
    {
        "employee_code": "EMP-1003",
        "first_name": "Rohan",
        "last_name": "Kulkarni",
        "email": "rohan.kulkarni@apexworkforce.com",
        "phone": "+91 98765 11003",
        "dept_code": "PRD",
        "job_title": "Senior Product Manager",
        "employment_type": "Full-Time",
        "salary": Decimal("126000.00"),
        "date_of_birth": date(1991, 1, 8),
        "hire_date": date(2022, 1, 10),
        "status": "Active",
        "emergency_contact": "Meera Kulkarni (+91 98765 11077)",
        "address": "77 Koregaon Park, Pune, MH 411001",
    },
    {
        "employee_code": "EMP-1004",
        "first_name": "Ananya",
        "last_name": "Nair",
        "email": "ananya.nair@apexworkforce.com",
        "phone": "+91 98765 11004",
        "dept_code": "HR",
        "job_title": "HR Business Partner",
        "employment_type": "Full-Time",
        "salary": Decimal("88000.00"),
        "date_of_birth": date(1994, 7, 30),
        "hire_date": date(2022, 8, 1),
        "status": "On Leave",
        "emergency_contact": "Vikram Nair (+91 98765 11066)",
        "address": "12 Marine Drive, Kochi, KL 682031",
    },
    {
        "employee_code": "EMP-1005",
        "first_name": "Daniel",
        "last_name": "Brooks",
        "email": "daniel.brooks@apexworkforce.com",
        "phone": "+1 415 555 0145",
        "dept_code": "FIN",
        "job_title": "Financial Controller",
        "employment_type": "Full-Time",
        "salary": Decimal("132000.00"),
        "date_of_birth": date(1988, 11, 19),
        "hire_date": date(2019, 3, 4),
        "status": "Active",
        "emergency_contact": "Clara Brooks (+1 415 555 0198)",
        "address": "500 Howard St, San Francisco, CA 94105",
    },
    {
        "employee_code": "EMP-1006",
        "first_name": "Kavya",
        "last_name": "Reddy",
        "email": "kavya.reddy@apexworkforce.com",
        "phone": "+91 98765 11006",
        "dept_code": "MKT",
        "job_title": "Growth Marketing Lead",
        "employment_type": "Full-Time",
        "salary": Decimal("96000.00"),
        "date_of_birth": date(1995, 3, 12),
        "hire_date": date(2023, 2, 20),
        "status": "Active",
        "emergency_contact": "Srinivas Reddy (+91 98765 11055)",
        "address": "9 Jubilee Hills, Hyderabad, TS 500033",
    },
    {
        "employee_code": "EMP-1007",
        "first_name": "Marcus",
        "last_name": "Chen",
        "email": "marcus.chen@apexworkforce.com",
        "phone": "+1 650 555 0182",
        "dept_code": "ENG",
        "job_title": "QA Automation Consultant",
        "employment_type": "Contract",
        "salary": Decimal("92000.00"),
        "date_of_birth": date(1992, 6, 25),
        "hire_date": date(2024, 5, 6),
        "status": "Active",
        "emergency_contact": "Lin Chen (+1 650 555 0171)",
        "address": "240 Castro St, Mountain View, CA 94041",
    },
    {
        "employee_code": "EMP-1008",
        "first_name": "Sneha",
        "last_name": "Verma",
        "email": "sneha.verma@apexworkforce.com",
        "phone": "+91 98765 11008",
        "dept_code": "OPS",
        "job_title": "Operations Coordinator",
        "employment_type": "Part-Time",
        "salary": Decimal("54000.00"),
        "date_of_birth": date(1997, 12, 3),
        "hire_date": date(2023, 10, 2),
        "status": "Inactive",
        "emergency_contact": "Amit Verma (+91 98765 11044)",
        "address": "64 Connaught Place, New Delhi, DL 110001",
    },
    {
        "employee_code": "EMP-1009",
        "first_name": "Siddharth",
        "last_name": "Joshi",
        "email": "siddharth.joshi@apexworkforce.com",
        "phone": "+91 98765 11009",
        "dept_code": "ENG",
        "job_title": "Software Engineering Intern",
        "employment_type": "Intern",
        "salary": Decimal("32000.00"),
        "date_of_birth": date(2003, 5, 14),
        "hire_date": date(2025, 1, 15),
        "status": "Active",
        "emergency_contact": "Sunita Joshi (+91 98765 11033)",
        "address": "15 Shivaji Nagar, Pune, MH 411005",
    },
    {
        "employee_code": "EMP-1010",
        "first_name": "Elena",
        "last_name": "Rodriguez",
        "email": "elena.rodriguez@apexworkforce.com",
        "phone": "+1 212 555 0163",
        "dept_code": "PRD",
        "job_title": "UI/UX Designer",
        "employment_type": "Full-Time",
        "salary": Decimal("104000.00"),
        "date_of_birth": date(1993, 8, 9),
        "hire_date": date(2024, 11, 1),
        "status": "Active",
        "emergency_contact": "Carlos Rodriguez (+1 212 555 0122)",
        "address": "118 Mercer St, New York, NY 10012",
    },
]


class Command(BaseCommand):
    help = "Seed departments, employees, attendance logs, and leave requests (idempotent)."

    def handle(self, *args, **options):
        dept_map = {}
        dept_created = 0
        for code, name, description in SAMPLE_DEPARTMENTS:
            dept, created = Department.objects.get_or_create(
                code=code,
                defaults={"name": name, "description": description},
            )
            dept_map[code] = dept
            if created:
                dept_created += 1

        emp_created = 0
        for row in SAMPLE_EMPLOYEES:
            data = row.copy()
            dept_code = data.pop("dept_code")
            code = data.pop("employee_code")
            data["department"] = dept_map[dept_code]
            _, created = Employee.objects.get_or_create(
                employee_code=code,
                defaults=data,
            )
            if created:
                emp_created += 1

        # Seed attendance for today & previous 2 days
        employees = list(Employee.objects.order_by("employee_code"))
        att_created = 0
        today = date.today()
        pattern = [
            ("Present", time(8, 55), time(17, 45), "In office"),
            ("Remote", time(9, 5), time(18, 0), "Work from home"),
            ("Present", time(9, 0), time(17, 30), "In office"),
            ("Absent", None, None, "Approved leave"),
            ("Present", time(8, 45), time(17, 20), "In office"),
            ("Late", time(10, 15), time(18, 30), "Traffic delay"),
            ("Remote", time(9, 10), time(17, 50), "Remote sprint"),
            ("Half Day", time(9, 0), time(13, 0), "Medical appointment"),
            ("Present", time(9, 0), time(17, 30), "Onboarding session"),
            ("Remote", time(9, 12), time(18, 5), "Design review"),
        ]
        for day_offset in range(3):
            target_date = today - timedelta(days=day_offset)
            for idx, emp in enumerate(employees):
                status, cin, cout, note = pattern[(idx + day_offset) % len(pattern)]
                _, created = AttendanceRecord.objects.get_or_create(
                    employee=emp,
                    date=target_date,
                    defaults={
                        "status": status,
                        "check_in": cin,
                        "check_out": cout,
                        "notes": note,
                    },
                )
                if created:
                    att_created += 1

        # Seed leave requests
        leave_created = 0
        leave_seeds = [
            ("EMP-1004", "Annual", today - timedelta(days=2), today + timedelta(days=3), "Family vacation in Goa", "Approved"),
            ("EMP-1002", "Sick", today + timedelta(days=1), today + timedelta(days=2), "Dental surgery recovery", "Pending"),
            ("EMP-1006", "Casual", today + timedelta(days=5), today + timedelta(days=5), "Personal errand", "Pending"),
            ("EMP-1009", "Annual", today + timedelta(days=12), today + timedelta(days=15), "University convocation", "Pending"),
            ("EMP-1003", "Casual", today - timedelta(days=10), today - timedelta(days=9), "Home relocation", "Approved"),
            ("EMP-1007", "Unpaid", today - timedelta(days=14), today - timedelta(days=13), "Conference travel", "Rejected"),
        ]
        for code, ltype, sdate, edate, reason, lstatus in leave_seeds:
            emp = Employee.objects.filter(employee_code=code).first()
            if emp and not LeaveRequest.objects.filter(
                employee=emp, start_date=sdate, leave_type=ltype
            ).exists():
                LeaveRequest.objects.create(
                    employee=emp,
                    leave_type=ltype,
                    start_date=sdate,
                    end_date=edate,
                    reason=reason,
                    status=lstatus,
                )
                leave_created += 1

        self.stdout.write(
            self.style.SUCCESS(
                f"Seed complete: {dept_created} departments, {emp_created} employees, "
                f"{att_created} attendance logs, {leave_created} leave requests."
            )
        )
