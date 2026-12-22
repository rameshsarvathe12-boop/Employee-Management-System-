function getCsrfToken() {
  const match = document.cookie.match(/(?:^|;\s*)csrftoken=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

async function request(url, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = {
    Accept: "application/json",
    ...(options.headers || {}),
  };

  if (options.body && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    const token = getCsrfToken();
    if (token) headers["X-CSRFToken"] = token;
  }

  const res = await fetch(url, {
    ...options,
    method,
    headers,
    credentials: "same-origin",
  });

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { error: text || "Unexpected server response." };
  }

  if (!res.ok) {
    const err = new Error(data?.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.details = data?.details || null;
    throw err;
  }
  return data;
}

function qsFrom(params = {}) {
  const s = new URLSearchParams(
    Object.entries(params).filter(([, v]) => v !== "" && v != null)
  ).toString();
  return s ? `?${s}` : "";
}

export const api = {
  getStats: () => request("/api/stats/"),

  // Accounts (login, logout, registration, user roles)
  getMe: () => request("/api/accounts/me/"),
  login: (payload) =>
    request("/api/accounts/login/", { method: "POST", body: JSON.stringify(payload) }),
  register: (payload) =>
    request("/api/accounts/register/", { method: "POST", body: JSON.stringify(payload) }),
  logout: () => request("/api/accounts/logout/", { method: "POST" }),
  getUsers: (params = {}) => request(`/api/accounts/users/${qsFrom(params)}`),
  updateUser: (id, payload) =>
    request(`/api/accounts/users/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deleteUser: (id) =>
    request(`/api/accounts/users/${id}/`, { method: "DELETE" }),

  // Employees
  getEmployees: (params = {}) => request(`/api/employees/${qsFrom(params)}`),
  getEmployee: (id) => request(`/api/employees/${id}/`),
  createEmployee: (payload) =>
    request("/api/employees/", { method: "POST", body: JSON.stringify(payload) }),
  updateEmployee: (id, payload) =>
    request(`/api/employees/${id}/`, { method: "PUT", body: JSON.stringify(payload) }),
  deleteEmployee: (id) =>
    request(`/api/employees/${id}/`, { method: "DELETE" }),

  // Departments & Employee Assignments
  getDepartments: () => request("/api/departments/"),
  createDepartment: (payload) =>
    request("/api/departments/", { method: "POST", body: JSON.stringify(payload) }),
  deleteDepartment: (id) =>
    request(`/api/departments/${id}/`, { method: "DELETE" }),
  assignEmployee: (deptId, payload) =>
    request(`/api/departments/${deptId}/assign/`, { method: "POST", body: JSON.stringify(payload) }),

  // Attendance
  getAttendance: (params = {}) => request(`/api/attendance/${qsFrom(params)}`),
  saveAttendance: (payload) =>
    request("/api/attendance/", { method: "POST", body: JSON.stringify(payload) }),
  bulkAttendance: (payload) =>
    request("/api/attendance/bulk/", { method: "POST", body: JSON.stringify(payload) }),
  deleteAttendance: (id) =>
    request(`/api/attendance/${id}/`, { method: "DELETE" }),

  // Leaves
  getLeaves: (params = {}) => request(`/api/leaves/${qsFrom(params)}`),
  createLeave: (payload) =>
    request("/api/leaves/", { method: "POST", body: JSON.stringify(payload) }),
  updateLeaveStatus: (id, status, reviewer_note = "") =>
    request(`/api/leaves/${id}/`, {
      method: "PATCH",
      body: JSON.stringify({ status, reviewer_note }),
    }),
  deleteLeave: (id) =>
    request(`/api/leaves/${id}/`, { method: "DELETE" }),

  // Payroll (salaries, bonuses, deductions)
  getPayroll: (params = {}) => request(`/api/payroll/${qsFrom(params)}`),
  savePayrollEntry: (payload) =>
    request("/api/payroll/", { method: "POST", body: JSON.stringify(payload) }),
  updatePayrollEntry: (id, payload) =>
    request(`/api/payroll/${id}/`, { method: "PATCH", body: JSON.stringify(payload) }),
  deletePayrollEntry: (id) =>
    request(`/api/payroll/${id}/`, { method: "DELETE" }),
  generatePayroll: (pay_period) =>
    request("/api/payroll/generate/", { method: "POST", body: JSON.stringify({ pay_period }) }),
};

export function formatCurrency(value, decimals = 0) {
  const num = Number(value || 0);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(num);
}

export function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso + (iso.length === 10 ? "T00:00:00" : ""));
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
