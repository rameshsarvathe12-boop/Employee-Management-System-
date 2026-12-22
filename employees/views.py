"""
Backend views for the React-powered Employee Management System (EMS).

Serves:
- React SPA bundle (`frontend/dist/index.html`) with CSRF cookie
- Full REST JSON API for Employees, Departments, Attendance, Leave Requests,
  Payroll calculations, Analytics & Stats
- CSV exports for Employees and Payroll
- Custom 400 / 403 / 404 / 500 handlers
"""
import csv
import json
import logging
from datetime import date, time
from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.conf import settings
from django.core.management import call_command
from django.db import DatabaseError, IntegrityError, transaction
from django.db.models import Avg, Count, ProtectedError, Q, Sum
from django.http import FileResponse, HttpRequest, HttpResponse, JsonResponse
from django.shortcuts import render
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from .forms import AttendanceForm, DepartmentForm, EmployeeForm, LeaveRequestForm
from .models import AttendanceRecord, Department, Employee, LeaveRequest
from leaves.models import LeaveApplication

logger = logging.getLogger("employees")

ALLOWED_SORT_FIELDS = {
    "employee_code": "employee_code",
    "-employee_code": "-employee_code",
    "name": "first_name",
    "-name": "-first_name",
    "salary": "salary",
    "-salary": "-salary",
    "hire_date": "hire_date",
    "-hire_date": "-hire_date",
    "status": "status",
    "-status": "-status",
    "department": "department__name",
    "-department": "-department__name",
    "-created_at": "-created_at",
}


# ---------------------------------------------------------------------------
# Helpers & Serializers
# ---------------------------------------------------------------------------

def _suggest_next_employee_code() -> str:
    max_num = 1000
    for code in Employee.objects.values_list("employee_code", flat=True):
        if code.startswith("EMP-"):
            suffix = code[4:]
            if suffix.isdigit():
                max_num = max(max_num, int(suffix))
    return f"EMP-{max_num + 1}"


def _filtered_employees(request: HttpRequest):
    queryset = Employee.objects.select_related("department").all()

    query = request.GET.get("q", "").strip()
    dept_id = request.GET.get("department", "").strip()
    status = request.GET.get("status", "").strip()
    emp_type = request.GET.get("employment_type", "").strip()
    sort_key = request.GET.get("sort", "-created_at").strip()

    if query:
        queryset = queryset.filter(
            Q(employee_code__icontains=query)
            | Q(first_name__icontains=query)
            | Q(last_name__icontains=query)
            | Q(email__icontains=query)
            | Q(job_title__icontains=query)
            | Q(phone__icontains=query)
            | Q(department__name__icontains=query)
        )

    if dept_id.isdigit():
        queryset = queryset.filter(department_id=int(dept_id))

    if status in {c[0] for c in Employee.Status.choices}:
        queryset = queryset.filter(status=status)

    if emp_type in {c[0] for c in Employee.EmploymentType.choices}:
        queryset = queryset.filter(employment_type=emp_type)

    order_field = ALLOWED_SORT_FIELDS.get(sort_key, "-created_at")
    return queryset.order_by(order_field, "employee_code")


def _parse_json_body(request: HttpRequest):
    try:
        payload = json.loads(request.body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, JsonResponse({"error": "Invalid JSON payload."}, status=400)
    if not isinstance(payload, dict):
        return None, JsonResponse({"error": "JSON payload must be an object."}, status=400)
    return payload, None


def _serialize_employee(emp: Employee) -> dict:
    return {
        "id": emp.id,
        "employee_code": emp.employee_code,
        "first_name": emp.first_name,
        "last_name": emp.last_name,
        "full_name": emp.full_name,
        "initials": emp.initials,
        "email": emp.email,
        "phone": emp.phone,
        "department": {
            "id": emp.department_id,
            "name": emp.department.name,
            "code": emp.department.code,
        },
        "job_title": emp.job_title,
        "employment_type": emp.employment_type,
        "salary": str(emp.salary),
        "date_of_birth": emp.date_of_birth.isoformat() if emp.date_of_birth else None,
        "hire_date": emp.hire_date.isoformat(),
        "tenure": emp.tenure_label,
        "status": emp.status,
        "emergency_contact": emp.emergency_contact,
        "address": emp.address,
        "created_at": emp.created_at.isoformat(),
        "updated_at": emp.updated_at.isoformat(),
    }


def _calc_working_hours(check_in, check_out) -> float:
    if not check_in or not check_out:
        return 0.0
    in_mins = check_in.hour * 60 + check_in.minute
    out_mins = check_out.hour * 60 + check_out.minute
    if out_mins <= in_mins:
        return 0.0
    return round((out_mins - in_mins) / 60.0, 2)


def _serialize_attendance(rec: AttendanceRecord) -> dict:
    return {
        "id": rec.id,
        "employee": rec.employee_id,
        "employee_code": rec.employee.employee_code,
        "employee_name": rec.employee.full_name,
        "initials": rec.employee.initials,
        "department_name": rec.employee.department.name,
        "department_code": rec.employee.department.code,
        "job_title": rec.employee.job_title,
        "date": rec.date.isoformat(),
        "status": rec.status,
        "check_in": rec.check_in.strftime("%H:%M") if rec.check_in else None,
        "check_out": rec.check_out.strftime("%H:%M") if rec.check_out else None,
        "working_hours": _calc_working_hours(rec.check_in, rec.check_out),
        "notes": rec.notes,
        "updated_at": rec.updated_at.isoformat(),
    }


def _serialize_leave(lr: LeaveRequest) -> dict:
    return {
        "id": lr.id,
        "employee": lr.employee_id,
        "employee_code": lr.employee.employee_code,
        "employee_name": lr.employee.full_name,
        "initials": lr.employee.initials,
        "department_name": lr.employee.department.name,
        "department_code": lr.employee.department.code,
        "leave_type": lr.leave_type,
        "start_date": lr.start_date.isoformat(),
        "end_date": lr.end_date.isoformat(),
        "total_days": lr.total_days,
        "reason": lr.reason,
        "status": lr.status,
        "created_at": lr.created_at.isoformat(),
    }


# ---------------------------------------------------------------------------
# React SPA Entry View
# ---------------------------------------------------------------------------

@ensure_csrf_cookie
def spa_index(request: HttpRequest, resource: str = "") -> HttpResponse:
    """Serve the built React SPA index.html for all frontend routes."""
    index_path: Path = Path(settings.BASE_DIR) / "frontend" / "dist" / "index.html"
    if index_path.exists():
        return FileResponse(open(index_path, "rb"), content_type="text/html; charset=utf-8")
    return HttpResponse(
        "<h1>React frontend not built yet</h1>"
        "<p>Run <code>npm run build</code> inside <code>frontend/</code>.</p>",
        status=503,
    )


# ---------------------------------------------------------------------------
# Stats & Analytics API
# ---------------------------------------------------------------------------

def api_stats(request: HttpRequest) -> JsonResponse:
    """GET /api/stats/ - Complete dashboard KPIs, charts, attendance & leave summary."""
    emp_stats = Employee.objects.aggregate(
        total=Count("id"),
        active=Count("id", filter=Q(status=Employee.Status.ACTIVE)),
        on_leave=Count("id", filter=Q(status=Employee.Status.ON_LEAVE)),
        inactive=Count("id", filter=Q(status=Employee.Status.INACTIVE)),
        avg_salary=Avg("salary"),
        total_payroll=Sum("salary"),
    )
    total_employees = emp_stats["total"] or 0

    departments = []
    for d in (
        Department.objects.annotate(
            emp_count=Count("employees"),
            avg_salary=Avg("employees__salary"),
            total_payroll=Sum("employees__salary"),
        ).order_by("-emp_count", "name")
    ):
        pct = round((d.emp_count / total_employees) * 100) if total_employees else 0
        departments.append(
            {
                "id": d.id,
                "name": d.name,
                "code": d.code,
                "employee_count": d.emp_count,
                "avg_salary": float(round(d.avg_salary, 2)) if d.avg_salary else 0.0,
                "total_payroll": float(d.total_payroll) if d.total_payroll else 0.0,
                "percent": pct,
            }
        )

    type_breakdown = [
        {
            "type": row["employment_type"],
            "count": row["count"],
            "percent": round((row["count"] / total_employees) * 100) if total_employees else 0,
        }
        for row in Employee.objects.values("employment_type")
        .annotate(count=Count("id"))
        .order_by("-count")
    ]

    salary_bands = [
        {
            "label": "Under $60k",
            "count": Employee.objects.filter(salary__lt=Decimal("60000")).count(),
        },
        {
            "label": "$60k – $100k",
            "count": Employee.objects.filter(
                salary__gte=Decimal("60000"), salary__lt=Decimal("100000")
            ).count(),
        },
        {
            "label": "$100k – $130k",
            "count": Employee.objects.filter(
                salary__gte=Decimal("100000"), salary__lt=Decimal("130000")
            ).count(),
        },
        {
            "label": "$130k+",
            "count": Employee.objects.filter(salary__gte=Decimal("130000")).count(),
        },
    ]

    # Today's attendance snapshot (or latest available date if none logged today)
    today_str = date.today().isoformat()
    att_qs = AttendanceRecord.objects.filter(date=date.today())
    att_date = today_str
    if not att_qs.exists():
        latest = AttendanceRecord.objects.order_by("-date").values_list("date", flat=True).first()
        if latest:
            att_qs = AttendanceRecord.objects.filter(date=latest)
            att_date = latest.isoformat()

    att_stats = att_qs.aggregate(
        total=Count("id"),
        present=Count("id", filter=Q(status=AttendanceRecord.Status.PRESENT)),
        remote=Count("id", filter=Q(status=AttendanceRecord.Status.REMOTE)),
        late=Count("id", filter=Q(status=AttendanceRecord.Status.LATE)),
        half_day=Count("id", filter=Q(status=AttendanceRecord.Status.HALF_DAY)),
        absent=Count("id", filter=Q(status=AttendanceRecord.Status.ABSENT)),
    )
    att_total = att_stats["total"] or 0
    present_effective = (
        (att_stats["present"] or 0) + (att_stats["remote"] or 0) + (att_stats["late"] or 0)
    )
    attendance_rate = round((present_effective / att_total) * 100) if att_total else 0

    pending_leaves = LeaveApplication.objects.filter(status=LeaveApplication.Status.PENDING).count()
    approved_leaves = LeaveApplication.objects.filter(status=LeaveApplication.Status.APPROVED).count()
    total_leaves = LeaveApplication.objects.count()

    recent_employees = [
        _serialize_employee(e)
        for e in Employee.objects.select_related("department").order_by("-hire_date", "-created_at")[:6]
    ]

    return JsonResponse(
        {
            "total_employees": total_employees,
            "active_employees": emp_stats["active"] or 0,
            "on_leave_employees": emp_stats["on_leave"] or 0,
            "inactive_employees": emp_stats["inactive"] or 0,
            "departments": len(departments),
            "average_salary": float(round(emp_stats["avg_salary"], 2)) if emp_stats["avg_salary"] else 0.0,
            "total_payroll": float(emp_stats["total_payroll"]) if emp_stats["total_payroll"] else 0.0,
            "monthly_payroll": float(round((emp_stats["total_payroll"] or Decimal("0")) / Decimal("12"), 2)),
            "suggested_code": _suggest_next_employee_code(),
            "department_breakdown": departments,
            "employment_type_breakdown": type_breakdown,
            "salary_bands": salary_bands,
            "attendance_snapshot": {
                "date": att_date,
                "total": att_total,
                "present": att_stats["present"] or 0,
                "remote": att_stats["remote"] or 0,
                "late": att_stats["late"] or 0,
                "half_day": att_stats["half_day"] or 0,
                "absent": att_stats["absent"] or 0,
                "rate": attendance_rate,
            },
            "leave_summary": {
                "pending": pending_leaves,
                "approved": approved_leaves,
                "total": total_leaves,
            },
            "recent_employees": recent_employees,
        }
    )


# ---------------------------------------------------------------------------
# Employees API
# ---------------------------------------------------------------------------

@require_http_methods(["GET", "POST"])
def api_employees(request: HttpRequest) -> JsonResponse:
    if request.method == "GET":
        results = [_serialize_employee(emp) for emp in _filtered_employees(request)]
        return JsonResponse({"count": len(results), "results": results})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    form = EmployeeForm(data=payload)
    if form.is_valid():
        try:
            with transaction.atomic():
                employee = form.save()
            logger.info("Created employee %s (%s)", employee.employee_code, employee.email)
            return JsonResponse(_serialize_employee(employee), status=201)
        except IntegrityError:
            return JsonResponse(
                {"error": "Duplicate employee_code or email."},
                status=409,
            )
    return JsonResponse({"error": "Validation failed.", "details": form.errors}, status=400)


@require_http_methods(["GET", "PUT", "PATCH", "DELETE"])
def api_employee_detail(request: HttpRequest, pk: int) -> JsonResponse:
    try:
        employee = Employee.objects.select_related("department").get(pk=pk)
    except Employee.DoesNotExist:
        return JsonResponse({"error": f"Employee with id {pk} not found."}, status=404)

    if request.method == "GET":
        data = _serialize_employee(employee)
        data["recent_attendance"] = [
            _serialize_attendance(a)
            for a in employee.attendance_records.select_related("employee__department")[:10]
        ]
        data["leave_requests"] = [
            _serialize_leave(lr)
            for lr in employee.leave_requests.select_related("employee__department")[:10]
        ]
        return JsonResponse(data)

    if request.method == "DELETE":
        code = employee.employee_code
        employee.delete()
        logger.info("Deleted employee %s", code)
        return JsonResponse({"message": f"Employee {code} deleted."}, status=200)

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    if request.method == "PATCH":
        merged = {
            "employee_code": employee.employee_code,
            "first_name": employee.first_name,
            "last_name": employee.last_name,
            "email": employee.email,
            "phone": employee.phone,
            "department": employee.department_id,
            "job_title": employee.job_title,
            "employment_type": employee.employment_type,
            "salary": str(employee.salary),
            "date_of_birth": employee.date_of_birth.isoformat() if employee.date_of_birth else "",
            "hire_date": employee.hire_date.isoformat(),
            "status": employee.status,
            "emergency_contact": employee.emergency_contact,
            "address": employee.address,
        }
        merged.update(payload)
        payload = merged

    if "salary" in payload and payload["salary"] not in (None, ""):
        try:
            Decimal(str(payload["salary"]))
        except InvalidOperation:
            return JsonResponse(
                {"error": "Validation failed.", "details": {"salary": ["Enter a valid number."]}},
                status=400,
            )

    form = EmployeeForm(data=payload, instance=employee)
    if form.is_valid():
        try:
            with transaction.atomic():
                updated = form.save()
            logger.info("Updated employee %s", updated.employee_code)
            return JsonResponse(_serialize_employee(updated), status=200)
        except IntegrityError:
            return JsonResponse(
                {"error": "Duplicate employee_code or email."},
                status=409,
            )
    return JsonResponse({"error": "Validation failed.", "details": form.errors}, status=400)


# ---------------------------------------------------------------------------
# Departments API
# ---------------------------------------------------------------------------

@require_http_methods(["GET", "POST"])
def api_departments(request: HttpRequest) -> JsonResponse:
    if request.method == "GET":
        items = []
        for d in Department.objects.annotate(
            emp_count=Count("employees"),
            avg_salary=Avg("employees__salary"),
            total_payroll=Sum("employees__salary"),
        ).prefetch_related("employees").order_by("name"):
            assigned = [
                {
                    "id": e.id,
                    "employee_code": e.employee_code,
                    "full_name": e.full_name,
                    "initials": e.initials,
                    "job_title": e.job_title,
                    "status": e.status,
                }
                for e in d.employees.all().order_by("first_name", "last_name")
            ]
            designations = sorted({e["job_title"] for e in assigned if e["job_title"]})
            items.append(
                {
                    "id": d.id,
                    "name": d.name,
                    "code": d.code,
                    "description": d.description,
                    "employee_count": d.emp_count,
                    "avg_salary": float(round(d.avg_salary, 2)) if d.avg_salary else 0.0,
                    "total_payroll": float(d.total_payroll) if d.total_payroll else 0.0,
                    "designations": designations,
                    "employees": assigned,
                }
            )
        return JsonResponse({"count": len(items), "results": items})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    form = DepartmentForm(data=payload)
    if form.is_valid():
        try:
            dept = form.save()
            return JsonResponse(
                {
                    "id": dept.id,
                    "name": dept.name,
                    "code": dept.code,
                    "description": dept.description,
                    "employee_count": 0,
                    "avg_salary": 0.0,
                    "total_payroll": 0.0,
                },
                status=201,
            )
        except IntegrityError:
            return JsonResponse({"error": "Department name or code already exists."}, status=409)
    return JsonResponse({"error": "Validation failed.", "details": form.errors}, status=400)


@require_http_methods(["POST"])
def api_department_assign(request: HttpRequest, pk: int) -> JsonResponse:
    """POST /api/departments/<pk>/assign/ - Reassign an employee and optionally update designation."""
    try:
        dept = Department.objects.get(pk=pk)
    except Department.DoesNotExist:
        return JsonResponse({"error": "Department not found."}, status=404)

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    emp = Employee.objects.filter(pk=payload.get("employee")).first()
    if not emp:
        return JsonResponse({"error": "Select a valid employee to assign."}, status=400)

    emp.department = dept
    new_title = (payload.get("job_title") or "").strip()
    if new_title:
        emp.job_title = new_title[:100]
    emp.save(update_fields=["department", "job_title", "updated_at"])
    return JsonResponse(
        {
            "message": f"Assigned {emp.full_name} to {dept.name}"
            + (f" as {emp.job_title}." if new_title else "."),
            "employee": _serialize_employee(emp),
        }
    )


@require_http_methods(["DELETE"])
def api_department_detail(request: HttpRequest, pk: int) -> JsonResponse:
    try:
        dept = Department.objects.get(pk=pk)
    except Department.DoesNotExist:
        return JsonResponse({"error": "Department not found."}, status=404)

    try:
        name = dept.name
        dept.delete()
        return JsonResponse({"message": f"Department '{name}' deleted."})
    except ProtectedError:
        count = dept.employees.count()
        return JsonResponse(
            {
                "error": (
                    f"Cannot delete '{dept.name}' because {count} "
                    f"employee{'s are' if count != 1 else ' is'} still assigned to it."
                )
            },
            status=409,
        )


# ---------------------------------------------------------------------------
# Attendance API
# ---------------------------------------------------------------------------

@require_http_methods(["GET", "POST"])
def api_attendance(request: HttpRequest) -> JsonResponse:
    if request.method == "GET":
        date_str = request.GET.get("date", "").strip()
        status = request.GET.get("status", "").strip()
        emp_id = request.GET.get("employee", "").strip()
        query = request.GET.get("q", "").strip()

        qs = AttendanceRecord.objects.select_related("employee__department").all()
        if date_str:
            qs = qs.filter(date=date_str)
        if status in {c[0] for c in AttendanceRecord.Status.choices}:
            qs = qs.filter(status=status)
        if emp_id.isdigit():
            qs = qs.filter(employee_id=int(emp_id))
        if query:
            qs = qs.filter(
                Q(employee__first_name__icontains=query)
                | Q(employee__last_name__icontains=query)
                | Q(employee__employee_code__icontains=query)
                | Q(notes__icontains=query)
            )

        results = [_serialize_attendance(r) for r in qs[:200]]
        hours_list = [r["working_hours"] for r in results if r["working_hours"] > 0]
        total_hours = round(sum(hours_list), 2)
        avg_hours = round(total_hours / len(hours_list), 2) if hours_list else 0.0
        summary = qs.aggregate(
            total=Count("id"),
            present=Count("id", filter=Q(status=AttendanceRecord.Status.PRESENT)),
            remote=Count("id", filter=Q(status=AttendanceRecord.Status.REMOTE)),
            late=Count("id", filter=Q(status=AttendanceRecord.Status.LATE)),
            half_day=Count("id", filter=Q(status=AttendanceRecord.Status.HALF_DAY)),
            absent=Count("id", filter=Q(status=AttendanceRecord.Status.ABSENT)),
        )
        summary_dict = {k: (v or 0) for k, v in summary.items()}
        summary_dict["total_hours"] = total_hours
        summary_dict["avg_hours"] = avg_hours
        return JsonResponse(
            {
                "count": len(results),
                "summary": summary_dict,
                "results": results,
            }
        )

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    # Upsert if employee + date already exists
    emp_id = payload.get("employee")
    rec_date = payload.get("date") or date.today().isoformat()
    payload["date"] = rec_date
    existing = None
    if emp_id and rec_date:
        existing = AttendanceRecord.objects.filter(employee_id=emp_id, date=rec_date).first()

    form = AttendanceForm(data=payload, instance=existing)
    if form.is_valid():
        try:
            rec = form.save()
            rec = AttendanceRecord.objects.select_related("employee__department").get(pk=rec.pk)
            return JsonResponse(_serialize_attendance(rec), status=200 if existing else 201)
        except IntegrityError:
            return JsonResponse({"error": "Attendance record conflict."}, status=409)
    return JsonResponse({"error": "Validation failed.", "details": form.errors}, status=400)


@require_http_methods(["POST"])
def api_attendance_bulk(request: HttpRequest) -> JsonResponse:
    """POST /api/attendance/bulk/ - Mark all active employees for a date."""
    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    rec_date_str = payload.get("date") or date.today().isoformat()
    status = payload.get("status", AttendanceRecord.Status.PRESENT)
    if status not in {c[0] for c in AttendanceRecord.Status.choices}:
        return JsonResponse({"error": "Invalid attendance status."}, status=400)

    try:
        rec_date = date.fromisoformat(rec_date_str)
    except ValueError:
        return JsonResponse({"error": "Invalid date format (expected YYYY-MM-DD)."}, status=400)

    check_in = None if status == AttendanceRecord.Status.ABSENT else time(9, 0)
    check_out = None if status == AttendanceRecord.Status.ABSENT else time(17, 30)

    count = 0
    with transaction.atomic():
        for emp in Employee.objects.filter(status=Employee.Status.ACTIVE):
            AttendanceRecord.objects.update_or_create(
                employee=emp,
                date=rec_date,
                defaults={
                    "status": status,
                    "check_in": check_in,
                    "check_out": check_out,
                    "notes": payload.get("notes", "Bulk marked"),
                },
            )
            count += 1

    return JsonResponse({"message": f"Marked {count} active employees as {status}.", "count": count})


@require_http_methods(["PATCH", "DELETE"])
def api_attendance_detail(request: HttpRequest, pk: int) -> JsonResponse:
    try:
        rec = AttendanceRecord.objects.select_related("employee__department").get(pk=pk)
    except AttendanceRecord.DoesNotExist:
        return JsonResponse({"error": "Attendance record not found."}, status=404)

    if request.method == "DELETE":
        rec.delete()
        return JsonResponse({"message": "Attendance record deleted."})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    merged = {
        "employee": rec.employee_id,
        "date": rec.date.isoformat(),
        "status": rec.status,
        "check_in": rec.check_in.strftime("%H:%M") if rec.check_in else "",
        "check_out": rec.check_out.strftime("%H:%M") if rec.check_out else "",
        "notes": rec.notes,
    }
    merged.update(payload)
    form = AttendanceForm(data=merged, instance=rec)
    if form.is_valid():
        updated = form.save()
        updated = AttendanceRecord.objects.select_related("employee__department").get(pk=updated.pk)
        return JsonResponse(_serialize_attendance(updated))
    return JsonResponse({"error": "Validation failed.", "details": form.errors}, status=400)


# ---------------------------------------------------------------------------
# Leave Requests API
# ---------------------------------------------------------------------------

@require_http_methods(["GET", "POST"])
def api_leaves(request: HttpRequest) -> JsonResponse:
    if request.method == "GET":
        status = request.GET.get("status", "").strip()
        leave_type = request.GET.get("leave_type", "").strip()
        qs = LeaveRequest.objects.select_related("employee__department").all()
        if status in {c[0] for c in LeaveRequest.Status.choices}:
            qs = qs.filter(status=status)
        if leave_type in {c[0] for c in LeaveRequest.LeaveType.choices}:
            qs = qs.filter(leave_type=leave_type)

        results = [_serialize_leave(lr) for lr in qs]
        summary = LeaveRequest.objects.aggregate(
            total=Count("id"),
            pending=Count("id", filter=Q(status=LeaveRequest.Status.PENDING)),
            approved=Count("id", filter=Q(status=LeaveRequest.Status.APPROVED)),
            rejected=Count("id", filter=Q(status=LeaveRequest.Status.REJECTED)),
        )
        return JsonResponse(
            {
                "count": len(results),
                "summary": {k: (v or 0) for k, v in summary.items()},
                "results": results,
            }
        )

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    payload.setdefault("status", LeaveRequest.Status.PENDING)
    form = LeaveRequestForm(data=payload)
    if form.is_valid():
        lr = form.save()
        lr = LeaveRequest.objects.select_related("employee__department").get(pk=lr.pk)
        return JsonResponse(_serialize_leave(lr), status=201)
    return JsonResponse({"error": "Validation failed.", "details": form.errors}, status=400)


@require_http_methods(["PATCH", "DELETE"])
def api_leave_detail(request: HttpRequest, pk: int) -> JsonResponse:
    try:
        lr = LeaveRequest.objects.select_related("employee__department").get(pk=pk)
    except LeaveRequest.DoesNotExist:
        return JsonResponse({"error": "Leave request not found."}, status=404)

    if request.method == "DELETE":
        lr.delete()
        return JsonResponse({"message": "Leave request deleted."})

    payload, error_response = _parse_json_body(request)
    if error_response:
        return error_response

    new_status = payload.get("status")
    if new_status and new_status not in {c[0] for c in LeaveRequest.Status.choices}:
        return JsonResponse({"error": "Invalid leave status."}, status=400)

    if new_status:
        lr.status = new_status
        lr.save(update_fields=["status", "updated_at"])
        lr = LeaveRequest.objects.select_related("employee__department").get(pk=lr.pk)
        return JsonResponse(_serialize_leave(lr))
    return JsonResponse({"error": "No valid fields provided to update."}, status=400)


# ---------------------------------------------------------------------------
# Payroll API
# ---------------------------------------------------------------------------

def _calc_payroll_row(emp: Employee) -> dict:
    annual = emp.salary
    monthly_base = round(annual / Decimal("12"), 2)
    allowance = round(monthly_base * Decimal("0.12"), 2)
    gross = monthly_base + allowance
    tax = round(gross * Decimal("0.18"), 2)
    net = gross - tax
    return {
        "id": emp.id,
        "employee_code": emp.employee_code,
        "full_name": emp.full_name,
        "initials": emp.initials,
        "department_name": emp.department.name,
        "department_code": emp.department.code,
        "job_title": emp.job_title,
        "employment_type": emp.employment_type,
        "status": emp.status,
        "annual_salary": float(annual),
        "monthly_base": float(monthly_base),
        "monthly_allowance": float(allowance),
        "monthly_gross": float(gross),
        "monthly_tax": float(tax),
        "monthly_net": float(net),
    }


def api_payroll(request: HttpRequest) -> JsonResponse:
    """GET /api/payroll/ - Computed payroll breakdown for active/on-leave staff."""
    rows = [
        _calc_payroll_row(emp)
        for emp in Employee.objects.select_related("department").order_by("-salary")
    ]
    total_annual = round(sum(r["annual_salary"] for r in rows), 2)
    total_monthly_gross = round(sum(r["monthly_gross"] for r in rows), 2)
    total_monthly_tax = round(sum(r["monthly_tax"] for r in rows), 2)
    total_monthly_net = round(sum(r["monthly_net"] for r in rows), 2)

    return JsonResponse(
        {
            "summary": {
                "headcount": len(rows),
                "total_annual": total_annual,
                "total_monthly_gross": total_monthly_gross,
                "total_monthly_tax": total_monthly_tax,
                "total_monthly_net": total_monthly_net,
            },
            "results": rows,
        }
    )


# ---------------------------------------------------------------------------
# CSV Exports
# ---------------------------------------------------------------------------

def export_employees_csv(request: HttpRequest) -> HttpResponse:
    queryset = _filtered_employees(request)
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="employees_export.csv"'
    writer = csv.writer(response)
    writer.writerow(
        [
            "Employee ID", "First Name", "Last Name", "Email", "Phone",
            "Department", "Job Title", "Employment Type", "Salary",
            "Date of Birth", "Hire Date", "Status", "Emergency Contact", "Address",
        ]
    )
    for emp in queryset:
        writer.writerow(
            [
                emp.employee_code, emp.first_name, emp.last_name, emp.email, emp.phone,
                emp.department.name, emp.job_title, emp.employment_type, f"{emp.salary:.2f}",
                emp.date_of_birth.isoformat() if emp.date_of_birth else "",
                emp.hire_date.isoformat(), emp.status, emp.emergency_contact,
                emp.address.replace("\n", " "),
            ]
        )
    return response


def export_payroll_csv(request: HttpRequest) -> HttpResponse:
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = 'attachment; filename="payroll_export.csv"'
    writer = csv.writer(response)
    writer.writerow(
        [
            "Employee ID", "Full Name", "Department", "Job Title", "Status",
            "Annual Salary", "Monthly Base", "Allowances (12%)", "Gross Monthly",
            "Est. Tax (18%)", "Net Monthly",
        ]
    )
    for emp in Employee.objects.select_related("department").order_by("employee_code"):
        r = _calc_payroll_row(emp)
        writer.writerow(
            [
                r["employee_code"], r["full_name"], r["department_name"], r["job_title"],
                r["status"], f"{r['annual_salary']:.2f}", f"{r['monthly_base']:.2f}",
                f"{r['monthly_allowance']:.2f}", f"{r['monthly_gross']:.2f}",
                f"{r['monthly_tax']:.2f}", f"{r['monthly_net']:.2f}",
            ]
        )
    return response


# ---------------------------------------------------------------------------
# Custom HTTP Error Handlers
# ---------------------------------------------------------------------------

def error_400(request: HttpRequest, exception=None) -> HttpResponse:
    return render(request, "errors/400.html", status=400)


def error_403(request: HttpRequest, exception=None) -> HttpResponse:
    return render(request, "errors/403.html", status=403)


def error_404(request: HttpRequest, exception=None) -> HttpResponse:
    return render(request, "errors/404.html", status=404)


def error_500(request: HttpRequest) -> HttpResponse:
    return render(request, "errors/500.html", status=500)


def api_setup(request: HttpRequest) -> JsonResponse:
    """One-time database migrate & seed endpoint protected by DJANGO_SECRET_KEY."""
    provided_key = request.GET.get("key") or request.headers.get("X-Setup-Key", "")
    if not provided_key or provided_key != settings.SECRET_KEY:
        return JsonResponse({"error": "Invalid or missing setup key."}, status=403)
    try:
        call_command("migrate", interactive=False, verbosity=0)
        call_command("seed_employees", verbosity=0)
        call_command("seed_modules", verbosity=0)
        return JsonResponse(
            {
                "status": "ok",
                "message": "Database migrated and seeded successfully (employees, departments, attendance, leaves, payroll, and demo accounts).",
            }
        )
    except Exception as exc:
        logger.exception("Setup error: %s", exc)
        return JsonResponse({"error": str(exc)}, status=500)
