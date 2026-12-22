import React, { useCallback, useEffect, useState } from "react";
import { api, formatCurrency } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { Avatar, ConfirmModal, LoadingState, Modal } from "../components/UI.jsx";

export default function DepartmentsPage({ notify, onDataChanged }) {
  const [departments, setDepartments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ name: "", code: "", description: "" });
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const [assignDept, setAssignDept] = useState(null);
  const [assignForm, setAssignForm] = useState({ employee: "", job_title: "" });

  const [delTarget, setDelTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, eRes] = await Promise.all([api.getDepartments(), api.getEmployees({})]);
      setDepartments(dRes.results || []);
      setEmployees(eRes.results || []);
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setErr("");
    try {
      await api.createDepartment({ ...form, code: form.code.trim().toUpperCase() });
      notify(`Created department '${form.name}'.`, "success");
      setOpen(false);
      setForm({ name: "", code: "", description: "" });
      await load();
      onDataChanged?.();
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAssign = async (e) => {
    e.preventDefault();
    if (!assignDept) return;
    setSaving(true);
    try {
      const res = await api.assignEmployee(assignDept.id, {
        employee: Number(assignForm.employee),
        job_title: assignForm.job_title,
      });
      notify(res.message, "success");
      setAssignDept(null);
      await load();
      onDataChanged?.();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!delTarget) return;
    setDeleting(true);
    try {
      await api.deleteDepartment(delTarget.id);
      notify(`Deleted department '${delTarget.name}'.`, "success");
      setDelTarget(null);
      await load();
      onDataChanged?.();
    } catch (error) {
      notify(error.message, "error");
      setDelTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div>
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-head">
          <div>
            <h3>Departments, Designations &amp; Employee Assignments</h3>
            <p>{departments.length} active departments with protected foreign-key integrity</p>
          </div>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => { setErr(""); setOpen(true); }}>
            <Icons.plus size={15} /> New Department
          </button>
        </div>
      </div>

      {loading ? (
        <LoadingState label="Loading departments..." />
      ) : (
        <div className="grid-3">
          {departments.map((d) => (
            <div key={d.id} className="dept-card">
              <div className="dept-card-top">
                <div>
                  <span className="badge-dept mono" style={{ marginBottom: 8 }}>{d.code}</span>
                  <h4>{d.name}</h4>
                </div>
                <button type="button" className="icon-btn danger" title="Delete department" onClick={() => setDelTarget(d)}>
                  <Icons.trash size={16} />
                </button>
              </div>
              <p>{d.description || "Core organizational unit."}</p>

              {/* Designations Chips */}
              {(d.designations || []).length > 0 && (
                <div>
                  <div style={{ fontSize: 10.5, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.06em", color: "#64748b", marginBottom: 6 }}>
                    Designations
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    {d.designations.map((title) => (
                      <span key={title} className="badge-neutral" style={{ fontSize: 11 }}>{title}</span>
                    ))}
                  </div>
                </div>
              )}

              {/* Assigned Employees preview */}
              {(d.employees || []).length > 0 && (
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    {d.employees.slice(0, 4).map((emp, idx) => (
                      <div key={emp.id} style={{ marginLeft: idx ? -8 : 0, border: "2px solid #fff", borderRadius: "50%" }} title={`${emp.full_name} · ${emp.job_title}`}>
                        <Avatar initials={emp.initials} deptCode={d.code} size="sm" />
                      </div>
                    ))}
                    {d.employees.length > 4 && (
                      <span style={{ fontSize: 11.5, color: "#64748b", marginLeft: 6 }}>+{d.employees.length - 4} more</span>
                    )}
                  </div>
                </div>
              )}

              <div className="dept-metrics">
                <div>
                  <strong className="tabular">{d.employee_count}</strong>
                  <span>Employees</span>
                </div>
                <div>
                  <strong className="tabular">{formatCurrency(d.avg_salary)}</strong>
                  <span>Avg Salary</span>
                </div>
                <div style={{ textAlign: "right" }}>
                  <strong className="tabular">{formatCurrency(d.total_payroll)}</strong>
                  <span>Total Payroll</span>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-soft btn-sm"
                style={{ width: "100%" }}
                onClick={() => {
                  const first = employees[0];
                  setAssignDept(d);
                  setAssignForm({
                    employee: first ? String(first.id) : "",
                    job_title: first ? first.job_title : "",
                  });
                }}
              >
                <Icons.userPlus size={14} /> Assign Employee / Designation
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Create Department Modal */}
      <Modal
        open={open}
        size="sm"
        title="Create Department"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" form="deptForm" className="btn btn-primary" disabled={saving}>
              {saving ? "Creating..." : "Create Department"}
            </button>
          </>
        }
      >
        {err && <div className="error-banner">{err}</div>}
        <form id="deptForm" onSubmit={handleCreate} style={{ display: "grid", gap: 14 }}>
          <div className="field">
            <label>Department Name <span className="req">*</span></label>
            <input className="form-control" required placeholder="e.g., Data Science" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
          </div>
          <div className="field">
            <label>Code (2–10 uppercase letters) <span className="req">*</span></label>
            <input className="form-control mono" required placeholder="e.g., DATA" value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} />
          </div>
          <div className="field">
            <label>Description</label>
            <textarea className="form-control" rows={2} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
          </div>
        </form>
      </Modal>

      {/* Assign Employee & Designation Modal */}
      <Modal
        open={Boolean(assignDept)}
        size="sm"
        title={assignDept ? `Assign to ${assignDept.name}` : ""}
        subtitle="Move an employee into this department and optionally update their designation."
        onClose={() => setAssignDept(null)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setAssignDept(null)}>Cancel</button>
            <button type="submit" form="assignForm" className="btn btn-primary" disabled={saving}>
              {saving ? "Assigning..." : "Save Assignment"}
            </button>
          </>
        }
      >
        <form id="assignForm" onSubmit={handleAssign} style={{ display: "grid", gap: 14 }}>
          <div className="field">
            <label>Employee <span className="req">*</span></label>
            <select
              className="form-control"
              value={assignForm.employee}
              onChange={(e) => {
                const emp = employees.find((x) => String(x.id) === e.target.value);
                setAssignForm({ employee: e.target.value, job_title: emp ? emp.job_title : "" });
              }}
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.full_name} ({emp.department.code} → {assignDept?.code})
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Designation / Job Title</label>
            <input
              className="form-control"
              placeholder="e.g., Engineering Manager"
              value={assignForm.job_title}
              onChange={(e) => setAssignForm((f) => ({ ...f, job_title: e.target.value }))}
            />
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(delTarget)}
        title="Delete Department"
        message={delTarget ? `Delete '${delTarget.name}' (${delTarget.code})? Departments with assigned employees are protected.` : ""}
        confirmLabel="Delete Department"
        busy={deleting}
        onCancel={() => setDelTarget(null)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
