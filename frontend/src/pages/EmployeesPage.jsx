import React, { useCallback, useEffect, useState } from "react";
import { api, formatCurrency, formatDate } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import {
  Avatar,
  ConfirmModal,
  DeptBadge,
  EmptyState,
  LoadingState,
  Modal,
  StatusBadge,
} from "../components/UI.jsx";

const EMPTY_FORM = {
  employee_code: "",
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  department: "",
  job_title: "",
  employment_type: "Full-Time",
  salary: "",
  date_of_birth: "",
  hire_date: new Date().toISOString().slice(0, 10),
  status: "Active",
  emergency_contact: "",
  address: "",
};

function validateClient(form) {
  const errors = {};
  if (!/^EMP-\d{4,6}$/i.test(form.employee_code.trim())) {
    errors.employee_code = "Use format EMP-XXXX (4 to 6 digits).";
  }
  if (form.first_name.trim().length < 2 || !/^[A-Za-z][A-Za-z\s.'-]*$/.test(form.first_name.trim())) {
    errors.first_name = "Enter a valid first name (letters only).";
  }
  if (!form.last_name.trim() || !/^[A-Za-z][A-Za-z\s.'-]*$/.test(form.last_name.trim())) {
    errors.last_name = "Enter a valid last name (letters only).";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) {
    errors.email = "Enter a valid email address.";
  }
  const digits = form.phone.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) {
    errors.phone = "Phone number must contain 7 to 15 digits.";
  }
  if (!form.department) errors.department = "Select a department.";
  if (form.job_title.trim().length < 2) errors.job_title = "Enter a job title.";
  const sal = parseFloat(form.salary);
  if (Number.isNaN(sal) || sal < 1000 || sal > 10000000) {
    errors.salary = "Salary must be between 1,000 and 10,000,000.";
  }
  const today = new Date().toISOString().slice(0, 10);
  if (!form.hire_date) errors.hire_date = "Hire date is required.";
  else if (form.hire_date > today) errors.hire_date = "Hire date cannot be in the future.";
  return errors;
}

export default function EmployeesPage({ notify, onDataChanged, openAddSignal, suggestedCode }) {
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    q: "",
    department: "",
    status: "",
    employment_type: "",
    sort: "-created_at",
  });

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  const [detailEmp, setDetailEmp] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [empRes, deptRes] = await Promise.all([
        api.getEmployees(filters),
        api.getDepartments(),
      ]);
      setEmployees(empRes.results || []);
      setDepartments(deptRes.results || []);
    } catch (err) {
      notify(err.message || "Failed to load employees.", "error");
    } finally {
      setLoading(false);
    }
  }, [filters, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = useCallback(() => {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      employee_code: suggestedCode || "EMP-1011",
      department: departments[0]?.id ? String(departments[0].id) : "",
    });
    setErrors({});
    setFormError("");
    setFormOpen(true);
  }, [suggestedCode, departments]);

  useEffect(() => {
    if (openAddSignal > 0) openCreate();
  }, [openAddSignal]); // eslint-disable-line react-hooks/exhaustive-deps

  const openEdit = (emp) => {
    setEditing(emp);
    setForm({
      employee_code: emp.employee_code,
      first_name: emp.first_name,
      last_name: emp.last_name,
      email: emp.email,
      phone: emp.phone,
      department: String(emp.department.id),
      job_title: emp.job_title,
      employment_type: emp.employment_type,
      salary: emp.salary,
      date_of_birth: emp.date_of_birth || "",
      hire_date: emp.hire_date,
      status: emp.status,
      emergency_contact: emp.emergency_contact || "",
      address: emp.address || "",
    });
    setErrors({});
    setFormError("");
    setFormOpen(true);
  };

  const handleField = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) setErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const clientErrors = validateClient(form);
    if (Object.keys(clientErrors).length > 0) {
      setErrors(clientErrors);
      setFormError("Please fix the highlighted validation errors.");
      return;
    }

    setSaving(true);
    setFormError("");
    try {
      const payload = {
        ...form,
        employee_code: form.employee_code.trim().toUpperCase(),
        email: form.email.trim().toLowerCase(),
        department: Number(form.department),
      };
      if (editing) {
        await api.updateEmployee(editing.id, payload);
        notify(`Updated ${payload.first_name} ${payload.last_name} (${payload.employee_code}).`, "success");
      } else {
        await api.createEmployee(payload);
        notify(`Created ${payload.first_name} ${payload.last_name} (${payload.employee_code}).`, "success");
      }
      setFormOpen(false);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      setFormError(err.message || "Could not save employee.");
      if (err.details) {
        const mapped = {};
        Object.entries(err.details).forEach(([k, v]) => {
          mapped[k] = Array.isArray(v) ? v[0] : String(v);
        });
        setErrors(mapped);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.deleteEmployee(deleteTarget.id);
      notify(`Deleted ${deleteTarget.full_name} (${deleteTarget.employee_code}).`, "success");
      setDeleteTarget(null);
      if (detailEmp?.id === deleteTarget.id) setDetailEmp(null);
      await loadData();
      onDataChanged?.();
    } catch (err) {
      notify(err.message || "Failed to delete employee.", "error");
    } finally {
      setDeleting(false);
    }
  };

  const exportUrl = `/employees/export/?${new URLSearchParams(
    Object.entries(filters).filter(([, v]) => v)
  ).toString()}`;

  return (
    <div className="card">
      <div className="card-head">
        <div>
          <h3>Employee Directory</h3>
          <p>{employees.length} matching employee record{employees.length !== 1 ? "s" : ""}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <a href={exportUrl} className="btn btn-secondary btn-sm">
            <Icons.download size={15} /> Export CSV
          </a>
          <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
            <Icons.plus size={15} /> Add Employee
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="toolbar">
        <div className="search-box">
          <Icons.search size={16} />
          <input
            type="search"
            className="form-control"
            placeholder="Search by ID, name, email, role, phone..."
            value={filters.q}
            onChange={(e) => setFilters((f) => ({ ...f, q: e.target.value }))}
          />
        </div>

        <select
          className="form-control compact"
          value={filters.department}
          onChange={(e) => setFilters((f) => ({ ...f, department: e.target.value }))}
        >
          <option value="">All Departments</option>
          {departments.map((d) => (
            <option key={d.id} value={d.id}>{d.name}</option>
          ))}
        </select>

        <select
          className="form-control compact"
          value={filters.status}
          onChange={(e) => setFilters((f) => ({ ...f, status: e.target.value }))}
        >
          <option value="">All Statuses</option>
          <option value="Active">Active</option>
          <option value="On Leave">On Leave</option>
          <option value="Inactive">Inactive</option>
        </select>

        <select
          className="form-control compact"
          value={filters.sort}
          onChange={(e) => setFilters((f) => ({ ...f, sort: e.target.value }))}
        >
          <option value="-created_at">Newest Added</option>
          <option value="employee_code">ID (A → Z)</option>
          <option value="name">Name (A → Z)</option>
          <option value="-salary">Salary (High → Low)</option>
          <option value="salary">Salary (Low → High)</option>
          <option value="-hire_date">Hire Date (Newest)</option>
        </select>

        {(filters.q || filters.department || filters.status) && (
          <button
            type="button"
            className="btn btn-soft btn-sm"
            onClick={() => setFilters({ q: "", department: "", status: "", employment_type: "", sort: "-created_at" })}
          >
            Reset
          </button>
        )}
      </div>

      {loading ? (
        <LoadingState label="Loading employees..." />
      ) : employees.length === 0 ? (
        <EmptyState
          icon={Icons.users}
          title="No employees found"
          description="Try adjusting your search query or filters, or create a new employee record."
          action={
            <button type="button" className="btn btn-primary btn-sm" onClick={openCreate}>
              <Icons.plus size={15} /> Add Employee
            </button>
          }
        />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Employee</th>
                <th>Department</th>
                <th>Type</th>
                <th>Annual Salary</th>
                <th>Hire Date</th>
                <th>Status</th>
                <th style={{ textAlign: "right" }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {employees.map((emp) => (
                <tr key={emp.id}>
                  <td><span className="mono">{emp.employee_code}</span></td>
                  <td>
                    <div className="person-cell">
                      <Avatar initials={emp.initials} deptCode={emp.department.code} />
                      <div>
                        <button type="button" className="person-name" onClick={() => setDetailEmp(emp)}>
                          {emp.full_name}
                        </button>
                        <span className="person-sub">{emp.job_title} &middot; {emp.email}</span>
                      </div>
                    </div>
                  </td>
                  <td><DeptBadge code={emp.department.code} name={emp.department.name} /></td>
                  <td><span className="badge-neutral">{emp.employment_type}</span></td>
                  <td className="tabular"><strong>{formatCurrency(emp.salary, 2)}</strong></td>
                  <td className="tabular">{formatDate(emp.hire_date)}</td>
                  <td><StatusBadge value={emp.status} /></td>
                  <td>
                    <div className="actions-cell">
                      <button type="button" className="icon-btn" title="View profile" onClick={() => setDetailEmp(emp)}>
                        <Icons.eye size={16} />
                      </button>
                      <button type="button" className="icon-btn" title="Edit employee" onClick={() => openEdit(emp)}>
                        <Icons.edit size={16} />
                      </button>
                      <button type="button" className="icon-btn danger" title="Delete employee" onClick={() => setDeleteTarget(emp)}>
                        <Icons.trash size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        size="lg"
        title={editing ? `Edit ${editing.full_name}` : "Add New Employee"}
        subtitle="Real-time client and Django server validation enabled."
        onClose={() => setFormOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setFormOpen(false)} disabled={saving}>
              Cancel
            </button>
            <button type="submit" form="empModalForm" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : editing ? "Save Changes" : "Create Employee"}
            </button>
          </>
        }
      >
        {formError && <div className="error-banner">{formError}</div>}
        <form id="empModalForm" onSubmit={handleSubmit} noValidate>
          <div className="form-grid">
            <div className="field">
              <label>Employee ID <span className="req">*</span></label>
              <input
                className={`form-control mono ${errors.employee_code ? "invalid" : ""}`}
                value={form.employee_code}
                placeholder="EMP-1011"
                onChange={(e) => handleField("employee_code", e.target.value)}
              />
              {errors.employee_code && <span className="field-error">{errors.employee_code}</span>}
            </div>

            <div className="field">
              <label>Status <span className="req">*</span></label>
              <select className="form-control" value={form.status} onChange={(e) => handleField("status", e.target.value)}>
                <option value="Active">Active</option>
                <option value="On Leave">On Leave</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="field">
              <label>First Name <span className="req">*</span></label>
              <input
                className={`form-control ${errors.first_name ? "invalid" : ""}`}
                value={form.first_name}
                placeholder="Priya"
                onChange={(e) => handleField("first_name", e.target.value)}
              />
              {errors.first_name && <span className="field-error">{errors.first_name}</span>}
            </div>

            <div className="field">
              <label>Last Name <span className="req">*</span></label>
              <input
                className={`form-control ${errors.last_name ? "invalid" : ""}`}
                value={form.last_name}
                placeholder="Sharma"
                onChange={(e) => handleField("last_name", e.target.value)}
              />
              {errors.last_name && <span className="field-error">{errors.last_name}</span>}
            </div>

            <div className="field">
              <label>Email Address <span className="req">*</span></label>
              <input
                type="email"
                className={`form-control ${errors.email ? "invalid" : ""}`}
                value={form.email}
                placeholder="name@apexworkforce.com"
                onChange={(e) => handleField("email", e.target.value)}
              />
              {errors.email && <span className="field-error">{errors.email}</span>}
            </div>

            <div className="field">
              <label>Phone Number <span className="req">*</span></label>
              <input
                className={`form-control ${errors.phone ? "invalid" : ""}`}
                value={form.phone}
                placeholder="+91 98765 43210"
                onChange={(e) => handleField("phone", e.target.value)}
              />
              {errors.phone && <span className="field-error">{errors.phone}</span>}
            </div>

            <div className="field">
              <label>Department <span className="req">*</span></label>
              <select
                className={`form-control ${errors.department ? "invalid" : ""}`}
                value={form.department}
                onChange={(e) => handleField("department", e.target.value)}
              >
                <option value="">Select department...</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name} ({d.code})</option>
                ))}
              </select>
              {errors.department && <span className="field-error">{errors.department}</span>}
            </div>

            <div className="field">
              <label>Job Title <span className="req">*</span></label>
              <input
                className={`form-control ${errors.job_title ? "invalid" : ""}`}
                value={form.job_title}
                placeholder="Senior Software Engineer"
                onChange={(e) => handleField("job_title", e.target.value)}
              />
              {errors.job_title && <span className="field-error">{errors.job_title}</span>}
            </div>

            <div className="field">
              <label>Employment Type</label>
              <select className="form-control" value={form.employment_type} onChange={(e) => handleField("employment_type", e.target.value)}>
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Contract">Contract</option>
                <option value="Intern">Intern</option>
              </select>
            </div>

            <div className="field">
              <label>Annual Salary (USD) <span className="req">*</span></label>
              <input
                type="number"
                step="0.01"
                className={`form-control tabular ${errors.salary ? "invalid" : ""}`}
                value={form.salary}
                placeholder="95000.00"
                onChange={(e) => handleField("salary", e.target.value)}
              />
              {errors.salary && <span className="field-error">{errors.salary}</span>}
            </div>

            <div className="field">
              <label>Date of Birth</label>
              <input
                type="date"
                className={`form-control ${errors.date_of_birth ? "invalid" : ""}`}
                value={form.date_of_birth}
                onChange={(e) => handleField("date_of_birth", e.target.value)}
              />
              {errors.date_of_birth && <span className="field-error">{errors.date_of_birth}</span>}
            </div>

            <div className="field">
              <label>Hire Date <span className="req">*</span></label>
              <input
                type="date"
                className={`form-control ${errors.hire_date ? "invalid" : ""}`}
                value={form.hire_date}
                onChange={(e) => handleField("hire_date", e.target.value)}
              />
              {errors.hire_date && <span className="field-error">{errors.hire_date}</span>}
            </div>

            <div className="field span-2">
              <label>Emergency Contact</label>
              <input
                className="form-control"
                value={form.emergency_contact}
                placeholder="Name and phone number"
                onChange={(e) => handleField("emergency_contact", e.target.value)}
              />
            </div>

            <div className="field span-2">
              <label>Residential Address</label>
              <textarea
                rows={2}
                className="form-control"
                value={form.address}
                placeholder="Street, city, state, postal code"
                onChange={(e) => handleField("address", e.target.value)}
              />
            </div>
          </div>
        </form>
      </Modal>

      {/* Profile Detail Modal */}
      <Modal
        open={Boolean(detailEmp)}
        size="md"
        title={detailEmp ? detailEmp.full_name : ""}
        subtitle={detailEmp ? `${detailEmp.employee_code} · ${detailEmp.job_title}` : ""}
        onClose={() => setDetailEmp(null)}
        footer={
          detailEmp && (
            <>
              <button type="button" className="btn btn-danger-soft" onClick={() => setDeleteTarget(detailEmp)}>
                <Icons.trash size={15} /> Delete
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  const target = detailEmp;
                  setDetailEmp(null);
                  openEdit(target);
                }}
              >
                <Icons.edit size={15} /> Edit Profile
              </button>
            </>
          )
        }
      >
        {detailEmp && (
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 22 }}>
              <Avatar initials={detailEmp.initials} deptCode={detailEmp.department.code} size="lg" />
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <DeptBadge code={detailEmp.department.code} name={detailEmp.department.name} />
                <StatusBadge value={detailEmp.status} />
                <span className="badge-neutral">{detailEmp.employment_type}</span>
              </div>
            </div>
            <dl className="detail-dl">
              <div><dt>Email</dt><dd><a href={`mailto:${detailEmp.email}`}>{detailEmp.email}</a></dd></div>
              <div><dt>Phone</dt><dd>{detailEmp.phone}</dd></div>
              <div><dt>Annual Salary</dt><dd className="tabular">{formatCurrency(detailEmp.salary, 2)}</dd></div>
              <div><dt>Hire Date</dt><dd>{formatDate(detailEmp.hire_date)} ({detailEmp.tenure})</dd></div>
              <div><dt>Date of Birth</dt><dd>{detailEmp.date_of_birth ? formatDate(detailEmp.date_of_birth) : "Not provided"}</dd></div>
              <div><dt>Emergency Contact</dt><dd>{detailEmp.emergency_contact || "Not provided"}</dd></div>
              <div style={{ gridColumn: "1 / -1" }}><dt>Address</dt><dd>{detailEmp.address || "Not provided"}</dd></div>
            </dl>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Employee Record"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.full_name} (${deleteTarget.employee_code})? This also removes their attendance and leave records.`
            : ""
        }
        confirmLabel="Delete Permanently"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
