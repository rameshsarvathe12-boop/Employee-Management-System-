"""REST API views for payroll management (salaries, bonuses, deductions, CSV)."""
import csv
import json
import re
from datetime import date
from decimal import Decimal, InvalidOperation

from django.db import IntegrityError, transaction
from django.db.models import Q
from django.http import HttpRequest, HttpResponse, JsonResponse
from django.views.decorators.http import require_http_methods

from employees.models import Employee
from .models import PayrollEntry


def _parse_json(request: HttpRequest):
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, JsonResponse({"error": "Invalid JSON payload."}, status=400)
    if not isinstance(data, dict):
        return None, JsonResponse({"error": "JSON body must be an object."}, status=400)
    return data, None


def _parse_money(value, field_name: str):
    try:
        amt = Decimal(str(value if value not in (None, "") else "0")).quantize(Decimal("0.01"))
    except (InvalidOperation, ValueError):
        return None, f"Enter a valid numeric amount for {field_name}."
    if amt < Decimal("0.00"):
        return None, f"{field_name.replace('_', ' ').title()} cannot be negative."
    if amt > Decimal("10000000.00"):
        return None, f"{field_name.replace('_', ' ').title()} exceeds maximum allowed value."
    return amt, None


def _serialize(entry: PayrollEntry) -> dict:
    return {
        "id": entry.id,
        "employee": entry.employee_id,
        "employee_code": entry.employee.employee_code,
        "full_name": entry.employee.full_name,
        "initials": entry.employee.initials,
        "department_name": entry.employee.department.name,
        "department_code": entry.employee.department.code,
        "job_title": entry.employee.job_title,
        "annual_salary": float(entry.employee.salary),
        "pay_period": entry.pay_period,
        "base_salary": float(entry.base_salary),
        "bonus": float(entry.bonus),
        "deductions": float(entry.deductions),
        "gross_pay": float(entry.gross_pay),
        "net_pay": float(entry.net_pay),
        "status": entry.status,
        "paid_date": entry.paid_date.isoformat() if entry.paid_date else None,
        "notes": entry.notes,
        "updated_at": entry.updated_at.isoformat(),
    }


def _current_period() -> str:
    return date.today().strftime("%Y-%m")


@require_http_methods(["GET", "POST"])
def api_payroll(request: HttpRequest) -> JsonResponse:
    """GET /api/payroll/ (list entries + summary) and POST /api/payroll/ (create/upsert)."""
    if request.method == "GET":
        period = request.GET.get("period", "").strip()
        status = request.GET.get("status", "").strip()
        search = request.GET.get("q", "").strip()

        qs = PayrollEntry.objects.select_related("employee__department").all()
        if period:
            qs = qs.filter(pay_period=period)
        if status in {c[0] for c in PayrollEntry.Status.choices}:
            qs = qs.filter(status=status)
        if search:
            qs = qs.filter(
                Q(employee__first_name__icontains=search)
                | Q(employee__last_name__icontains=search)
                | Q(employee__employee_code__icontains=search)
                | Q(notes__icontains=search)
            )

        rows = [_serialize(e) for e in qs]
        available_periods = sorted(
            set(PayrollEntry.objects.values_list("pay_period", flat=True)),
            reverse=True,
        )
        return JsonResponse(
            {
                "available_periods": available_periods or [_current_period()],
                "summary": {
                    "count": len(rows),
                    "headcount": len(rows),
                    "total_base": round(sum(r["base_salary"] for r in rows), 2),
                    "total_bonus": round(sum(r["bonus"] for r in rows), 2),
                    "total_deductions": round(sum(r["deductions"] for r in rows), 2),
                    "total_gross": round(sum(r["gross_pay"] for r in rows), 2),
                    "total_net": round(sum(r["net_pay"] for r in rows), 2),
                    "paid_count": sum(1 for r in rows if r["status"] == "Paid"),
                    "draft_count": sum(1 for r in rows if r["status"] == "Draft"),
                    "processed_count": sum(1 for r in rows if r["status"] == "Processed"),
                },
                "results": rows,
            }
        )

    data, err = _parse_json(request)
    if err:
        return err

    emp_id = data.get("employee")
    period = (data.get("pay_period") or _current_period()).strip()
    if not emp_id:
        return JsonResponse({"error": "Employee is required."}, status=400)
    if not re.fullmatch(r"\d{4}-\d{2}", period):
        return JsonResponse({"error": "Pay period must use YYYY-MM format."}, status=400)

    emp = Employee.objects.filter(pk=emp_id).first()
    if not emp:
        return JsonResponse({"error": "Selected employee does not exist."}, status=404)

    default_base = (emp.salary / Decimal("12")).quantize(Decimal("0.01"))
    base_salary, b_err = _parse_money(data.get("base_salary", default_base), "base_salary")
    bonus, bn_err = _parse_money(data.get("bonus", 0), "bonus")
    deductions, d_err = _parse_money(data.get("deductions", 0), "deductions")
    for m_err in (b_err, bn_err, d_err):
        if m_err:
            return JsonResponse({"error": m_err}, status=400)

    if deductions > base_salary + bonus:
        return JsonResponse(
            {"error": "Deductions cannot exceed base salary plus bonus."},
            status=400,
        )

    status = data.get("status") or PayrollEntry.Status.DRAFT
    if status not in {c[0] for c in PayrollEntry.Status.choices}:
        return JsonResponse({"error": "Invalid payroll status."}, status=400)

    paid_date = date.today() if status == PayrollEntry.Status.PAID else None
    notes = str(data.get("notes") or "").strip()[:255]

    try:
        entry, created = PayrollEntry.objects.update_or_create(
            employee=emp,
            pay_period=period,
            defaults={
                "base_salary": base_salary,
                "bonus": bonus,
                "deductions": deductions,
                "status": status,
                "paid_date": paid_date,
                "notes": notes,
            },
        )
    except IntegrityError:
        return JsonResponse({"error": "Payroll entry conflict."}, status=409)

    entry = PayrollEntry.objects.select_related("employee__department").get(pk=entry.pk)
    return JsonResponse(_serialize(entry), status=201 if created else 200)


@require_http_methods(["PATCH", "DELETE"])
def api_payroll_detail(request: HttpRequest, pk: int) -> JsonResponse:
    try:
        entry = PayrollEntry.objects.select_related("employee__department").get(pk=pk)
    except PayrollEntry.DoesNotExist:
        return JsonResponse({"error": "Payroll entry not found."}, status=404)

    if request.method == "DELETE":
        entry.delete()
        return JsonResponse({"message": "Payroll entry deleted."})

    data, err = _parse_json(request)
    if err:
        return err

    if "base_salary" in data:
        val, m_err = _parse_money(data["base_salary"], "base_salary")
        if m_err:
            return JsonResponse({"error": m_err}, status=400)
        entry.base_salary = val

    if "bonus" in data:
        val, m_err = _parse_money(data["bonus"], "bonus")
        if m_err:
            return JsonResponse({"error": m_err}, status=400)
        entry.bonus = val

    if "deductions" in data:
        val, m_err = _parse_money(data["deductions"], "deductions")
        if m_err:
            return JsonResponse({"error": m_err}, status=400)
        entry.deductions = val

    if entry.deductions > entry.base_salary + entry.bonus:
        return JsonResponse(
            {"error": "Deductions cannot exceed base salary plus bonus."},
            status=400,
        )

    if "status" in data:
        new_status = data["status"]
        if new_status not in {c[0] for c in PayrollEntry.Status.choices}:
            return JsonResponse({"error": "Invalid payroll status."}, status=400)
        entry.status = new_status
        if new_status == PayrollEntry.Status.PAID and not entry.paid_date:
            entry.paid_date = date.today()
        elif new_status != PayrollEntry.Status.PAID:
            entry.paid_date = None

    if "notes" in data:
        entry.notes = str(data["notes"] or "").strip()[:255]

    entry.save()
    return JsonResponse(_serialize(entry))


@require_http_methods(["POST"])
def api_payroll_generate(request: HttpRequest) -> JsonResponse:
    """POST /api/payroll/generate/ - Generate payroll entries for active staff."""
    data, err = _parse_json(request)
    if err:
        return err

    period = (data.get("pay_period") or _current_period()).strip()
    if not re.fullmatch(r"\d{4}-\d{2}", period):
        return JsonResponse({"error": "Pay period must use YYYY-MM format."}, status=400)

    created_count = 0
    with transaction.atomic():
        for emp in Employee.objects.filter(status__in=["Active", "On Leave"]):
            monthly_base = (emp.salary / Decimal("12")).quantize(Decimal("0.01"))
            default_deduction = (monthly_base * Decimal("0.15")).quantize(Decimal("0.01"))
            _, created = PayrollEntry.objects.get_or_create(
                employee=emp,
                pay_period=period,
                defaults={
                    "base_salary": monthly_base,
                    "bonus": Decimal("0.00"),
                    "deductions": default_deduction,
                    "status": PayrollEntry.Status.DRAFT,
                    "notes": "Auto-generated monthly payroll",
                },
            )
            if created:
                created_count += 1

    return JsonResponse(
        {
            "message": f"Generated {created_count} new payroll entries for {period}.",
            "created": created_count,
            "pay_period": period,
        }
    )


def export_payroll_csv(request: HttpRequest) -> HttpResponse:
    period = request.GET.get("period", "").strip()
    qs = PayrollEntry.objects.select_related("employee__department").all()
    if period:
        qs = qs.filter(pay_period=period)

    response = HttpResponse(content_type="text/csv; charset=utf-8")
    fname = f"payroll_{period or 'all'}.csv"
    response["Content-Disposition"] = f'attachment; filename="{fname}"'
    writer = csv.writer(response)
    writer.writerow(
        [
            "Employee ID", "Full Name", "Department", "Pay Period",
            "Base Salary", "Bonus", "Deductions", "Gross Pay", "Net Pay",
            "Status", "Paid Date", "Notes",
        ]
    )
    for e in qs:
        writer.writerow(
            [
                e.employee.employee_code, e.employee.full_name, e.employee.department.name,
                e.pay_period, f"{e.base_salary:.2f}", f"{e.bonus:.2f}", f"{e.deductions:.2f}",
                f"{e.gross_pay:.2f}", f"{e.net_pay:.2f}", e.status,
                e.paid_date.isoformat() if e.paid_date else "", e.notes,
            ]
        )
    return response
