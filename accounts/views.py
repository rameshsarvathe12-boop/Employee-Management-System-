"""REST API views for authentication (login, logout, registration) and user roles."""
import json
import logging
import re

from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.http import HttpRequest, JsonResponse
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_http_methods

from employees.models import Department
from .models import UserProfile

logger = logging.getLogger("employees")

VALID_ROLES = {choice[0] for choice in UserProfile.Role.choices}


def _parse_json(request: HttpRequest):
    try:
        data = json.loads(request.body.decode("utf-8") or "{}")
    except (UnicodeDecodeError, json.JSONDecodeError):
        return None, JsonResponse({"error": "Invalid JSON payload."}, status=400)
    if not isinstance(data, dict):
        return None, JsonResponse({"error": "JSON body must be an object."}, status=400)
    return data, None


def _get_or_create_profile(user: User) -> UserProfile:
    default_role = UserProfile.Role.ADMIN if user.is_superuser else UserProfile.Role.EMPLOYEE
    profile, _ = UserProfile.objects.select_related("department").get_or_create(
        user=user,
        defaults={"role": default_role},
    )
    return profile


def _serialize_user(user: User) -> dict:
    profile = _get_or_create_profile(user)
    full_name = user.get_full_name().strip() or user.username
    parts = full_name.split()
    initials = "".join(p[:1].upper() for p in parts[:2]) or user.username[:2].upper()
    return {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "full_name": full_name,
        "initials": initials,
        "role": profile.role,
        "phone": profile.phone,
        "title": profile.title,
        "department": (
            {"id": profile.department_id, "name": profile.department.name, "code": profile.department.code}
            if profile.department
            else None
        ),
        "is_active": user.is_active,
        "is_superuser": user.is_superuser,
        "date_joined": user.date_joined.isoformat(),
        "last_login": user.last_login.isoformat() if user.last_login else None,
    }


@ensure_csrf_cookie
def api_me(request: HttpRequest) -> JsonResponse:
    """GET /api/accounts/me/ - Return the currently signed-in user or anonymous status."""
    if not request.user.is_authenticated:
        return JsonResponse({"authenticated": False, "user": None})
    return JsonResponse({"authenticated": True, "user": _serialize_user(request.user)})


@require_http_methods(["POST"])
def api_login(request: HttpRequest) -> JsonResponse:
    """POST /api/accounts/login/ - Authenticate user with username (or email) & password."""
    data, err = _parse_json(request)
    if err:
        return err

    identifier = (data.get("username") or data.get("email") or "").strip()
    password = data.get("password") or ""

    if not identifier or not password:
        return JsonResponse(
            {"error": "Username/email and password are required."},
            status=400,
        )

    username = identifier
    if "@" in identifier:
        matched = User.objects.filter(email__iexact=identifier).first()
        if matched:
            username = matched.username

    user = authenticate(request, username=username, password=password)
    if user is None:
        return JsonResponse({"error": "Invalid username or password."}, status=401)
    if not user.is_active:
        return JsonResponse({"error": "This account has been deactivated."}, status=403)

    login(request, user)
    logger.info("User signed in: %s", user.username)
    return JsonResponse(
        {"message": f"Welcome back, {user.first_name or user.username}!", "user": _serialize_user(user)}
    )


@require_http_methods(["POST"])
def api_register(request: HttpRequest) -> JsonResponse:
    """POST /api/accounts/register/ - Create a new user account with role & validation."""
    data, err = _parse_json(request)
    if err:
        return err

    username = (data.get("username") or "").strip()
    email = (data.get("email") or "").strip().lower()
    first_name = (data.get("first_name") or "").strip()
    last_name = (data.get("last_name") or "").strip()
    password = data.get("password") or ""
    confirm_password = data.get("confirm_password") or password
    role = (data.get("role") or UserProfile.Role.EMPLOYEE).strip()
    phone = (data.get("phone") or "").strip()
    title = (data.get("title") or "").strip()
    dept_id = data.get("department")

    errors = {}
    if not username or not re.fullmatch(r"[A-Za-z0-9_.-]{3,30}", username):
        errors["username"] = "Username must be 3–30 chars (letters, numbers, ., _, -)."
    elif User.objects.filter(username__iexact=username).exists():
        errors["username"] = "That username is already taken."

    if not email or not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
        errors["email"] = "Enter a valid email address."
    elif User.objects.filter(email__iexact=email).exists():
        errors["email"] = "An account with this email already exists."

    if not password:
        errors["password"] = "Password is required."
    elif password != confirm_password:
        errors["confirm_password"] = "Passwords do not match."
    else:
        try:
            validate_password(password)
        except ValidationError as exc:
            errors["password"] = " ".join(exc.messages)

    if role not in VALID_ROLES:
        errors["role"] = f"Role must be one of: {', '.join(sorted(VALID_ROLES))}."

    if errors:
        return JsonResponse({"error": "Please fix the highlighted errors.", "details": errors}, status=400)

    department = None
    if dept_id:
        department = Department.objects.filter(pk=dept_id).first()

    try:
        with transaction.atomic():
            user = User.objects.create_user(
                username=username,
                email=email,
                password=password,
                first_name=first_name,
                last_name=last_name,
            )
            if role == UserProfile.Role.ADMIN:
                user.is_staff = True
                user.save(update_fields=["is_staff"])
            UserProfile.objects.create(
                user=user,
                role=role,
                phone=phone,
                title=title,
                department=department,
            )
    except IntegrityError:
        return JsonResponse({"error": "Username or email already exists."}, status=409)

    login(request, user)
    logger.info("Registered new user: %s (%s)", user.username, role)
    return JsonResponse(
        {"message": f"Account created! Signed in as {user.username}.", "user": _serialize_user(user)},
        status=201,
    )


@require_http_methods(["POST"])
def api_logout(request: HttpRequest) -> JsonResponse:
    """POST /api/accounts/logout/ - Sign out the current session."""
    username = request.user.username if request.user.is_authenticated else ""
    logout(request)
    if username:
        logger.info("User signed out: %s", username)
    return JsonResponse({"message": "You have been signed out."})


def api_users(request: HttpRequest) -> JsonResponse:
    """GET /api/accounts/users/ - List all user accounts & roles."""
    role_filter = request.GET.get("role", "").strip()
    search = request.GET.get("q", "").strip().lower()

    users = User.objects.select_related("profile", "profile__department").order_by("username")
    results = []
    role_counts = {r: 0 for r in VALID_ROLES}
    active_count = 0

    for u in users:
        s = _serialize_user(u)
        role_counts[s["role"]] = role_counts.get(s["role"], 0) + 1
        if s["is_active"]:
            active_count += 1
        if role_filter and s["role"] != role_filter:
            continue
        if search and search not in f"{s['username']} {s['full_name']} {s['email']} {s['role']}".lower():
            continue
        results.append(s)

    return JsonResponse(
        {
            "count": len(results),
            "summary": {
                "total": sum(role_counts.values()),
                "active": active_count,
                "admins": role_counts.get(UserProfile.Role.ADMIN, 0),
                "hr_managers": role_counts.get(UserProfile.Role.HR_MANAGER, 0),
                "employees": role_counts.get(UserProfile.Role.EMPLOYEE, 0),
            },
            "results": results,
        }
    )


@require_http_methods(["PATCH", "DELETE"])
def api_user_detail(request: HttpRequest, pk: int) -> JsonResponse:
    """PATCH/DELETE /api/accounts/users/<pk>/ - Update role/status or delete account."""
    try:
        user = User.objects.get(pk=pk)
    except User.DoesNotExist:
        return JsonResponse({"error": "User account not found."}, status=404)

    if request.method == "DELETE":
        if request.user.is_authenticated and request.user.pk == user.pk:
            return JsonResponse({"error": "You cannot delete your own active account."}, status=400)
        uname = user.username
        user.delete()
        return JsonResponse({"message": f"User '{uname}' deleted."})

    data, err = _parse_json(request)
    if err:
        return err

    profile = _get_or_create_profile(user)
    if "role" in data:
        new_role = data["role"]
        if new_role not in VALID_ROLES:
            return JsonResponse({"error": "Invalid role specified."}, status=400)
        profile.role = new_role
        user.is_staff = new_role == UserProfile.Role.ADMIN
        user.save(update_fields=["is_staff"])

    if "is_active" in data:
        if request.user.is_authenticated and request.user.pk == user.pk and not data["is_active"]:
            return JsonResponse({"error": "You cannot deactivate your own active account."}, status=400)
        user.is_active = bool(data["is_active"])
        user.save(update_fields=["is_active"])

    if "title" in data:
        profile.title = str(data["title"]).strip()[:80]
    if "phone" in data:
        profile.phone = str(data["phone"]).strip()[:20]
    profile.save()

    return JsonResponse({"message": f"Updated account '{user.username}'.", "user": _serialize_user(user)})
