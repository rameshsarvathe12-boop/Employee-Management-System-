"""REST API views for applying for leave and approving/rejecting requests."""
import json
from datetime import date

from django.db.models import Count, Q
from django.http import HttpRequest, JsonResponse
from django.views.decorators.http import require_http_methods

from employees.models import Employee
from .models import LeaveApplication


def _parse_json(request: HttpRequest):
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, JsonResponse({"error": "Invalid JSON payload."}, status=400)
    if not isinstance(data, dict):
        return None, JsonResponse({"error": "JSON body must be an object."}, status=400)
    return data, None


def _serialize(lv: LeaveApplication) -> dict:
    return {
        "id": lv.id,
        "employee": lv.employee_id,
        "employee_code": lv.employee.employee_code,
        "employee_name": lv.employee.full_name,
        "initials": lv.employee.initials,
        "department_name": lv.employee.department.name,
        "department_code": lv.employee.department.code,
        "leave_type": lv.leave_type,
        "start_date": lv.start_date.isoformat(),
        "end_date": lv.end_date.isoformat(),
        "total_days": lv.total_days,
        "reason": lv.reason,
        "status": lv.status,
        "reviewer_note": lv.reviewer_note,
        "reviewed_by": lv.reviewed_by,
        "created_at": lv.created_at.isoformat(),
    }


@require_http_methods(["GET", "POST"])
def api_leaves(request: HttpRequest) -> JsonResponse:
    if request.method == "GET":
        status = request.GET.get("status", "").strip()
        leave_type = request.GET.get("leave_type", "").strip()
        employee_id = request.GET.get("employee", "").strip()

        qs = LeaveApplication.objects.select_related("employee__department").all()
        if status in {c[0] for c in LeaveApplication.Status.choices}:
            qs = qs.filter(status=status)
        if leave_type in {c[0] for c in LeaveApplication.LeaveType.choices}:
            qs = qs.filter(leave_type=leave_type)
        if employee_id.isdigit():
            qs = qs.filter(employee_id=int(employee_id))

        results = [_serialize(lv) for lv in qs]
        summary = LeaveApplication.objects.aggregate(
            total=Count("id"),
            pending=Count("id", filter=Q(status=LeaveApplication.Status.PENDING)),
            approved=Count("id", filter=Q(status=LeaveApplication.Status.APPROVED)),
            rejected=Count("id", filter=Q(status=LeaveApplication.Status.REJECTED)),
        )
        return JsonResponse(
            {
                "count": len(results),
                "summary": {k: (v or 0) for k, v in summary.items()},
                "results": results,
            }
        )

    data, err = _parse_json(request)
    if err:
        return err

    emp = Employee.objects.filter(pk=data.get("employee")).first()
    if not emp:
        return JsonResponse({"error": "Select a valid employee."}, status=400)

    leave_type = data.get("leave_type") or LeaveApplication.LeaveType.ANNUAL
    if leave_type not in {c[0] for c in LeaveApplication.LeaveType.choices}:
        return JsonResponse({"error": "Invalid leave type."}, status=400)

    try:
        start_date = date.fromisoformat(data.get("start_date") or "")
        end_date = date.fromisoformat(data.get("end_date") or "")
    except ValueError:
        return JsonResponse({"error": "Valid start and end dates (YYYY-MM-DD) are required."}, status=400)

    if end_date < start_date:
        return JsonResponse({"error": "End date cannot be earlier than start date."}, status=400)

    lv = LeaveApplication.objects.create(
        employee=emp,
        leave_type=leave_type,
        start_date=start_date,
        end_date=end_date,
        reason=str(data.get("reason") or "").strip(),
        status=LeaveApplication.Status.PENDING,
    )
    lv = LeaveApplication.objects.select_related("employee__department").get(pk=lv.pk)
    return JsonResponse(_serialize(lv), status=201)


@require_http_methods(["PATCH", "DELETE"])
def api_leave_detail(request: HttpRequest, pk: int) -> JsonResponse:
    try:
        lv = LeaveApplication.objects.select_related("employee__department").get(pk=pk)
    except LeaveApplication.DoesNotExist:
        return JsonResponse({"error": "Leave request not found."}, status=404)

    if request.method == "DELETE":
        lv.delete()
        return JsonResponse({"message": "Leave request deleted."})

    data, err = _parse_json(request)
    if err:
        return err

    new_status = data.get("status")
    if new_status not in {c[0] for c in LeaveApplication.Status.choices}:
        return JsonResponse({"error": "Invalid leave status."}, status=400)

    lv.status = new_status
    if "reviewer_note" in data:
        lv.reviewer_note = str(data.get("reviewer_note") or "").strip()[:255]
    if request.user.is_authenticated:
        lv.reviewed_by = request.user.get_full_name().strip() or request.user.username
    elif not lv.reviewed_by:
        lv.reviewed_by = "HR Admin"

    lv.save()
    lv = LeaveApplication.objects.select_related("employee__department").get(pk=lv.pk)
    return JsonResponse(_serialize(lv))
