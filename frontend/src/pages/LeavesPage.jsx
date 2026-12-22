import React, { useCallback, useEffect, useState } from "react";
import { api, formatDate } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { Avatar, EmptyState, LoadingState, Modal, StatusBadge } from "../components/UI.jsx";

export default function LeavesPage({ notify, onDataChanged }) {
  const [leaves, setLeaves] = useState([]);
  const [summary, setSummary] = useState({});
  const [employees, setEmployees] = useState([]);
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    employee: "",
    leave_type: "Annual",
    start_date: new Date().toISOString().slice(0, 10),
    end_date: new Date().toISOString().slice(0, 10),
    reason: "",
  });
  const [err, setErr] = useState("");
  const [saving, setSaving] = useState(false);

  const [reviewTarget, setReviewTarget] = useState(null);
  const [reviewNote, setReviewNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [lvRes, empRes] = await Promise.all([
        api.getLeaves({ status: statusFilter }),
        api.getEmployees({}),
      ]);
      setLeaves(lvRes.results || []);
      setSummary(lvRes.summary || {});
      setEmployees(empRes.results || []);
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const submitReview = async (status) => {
    if (!reviewTarget) return;
    try {
      await api.updateLeaveStatus(reviewTarget.id, status, reviewNote);
      notify(`Leave request for ${reviewTarget.employee_name} ${status.toLowerCase()}.`, "success");
      setReviewTarget(null);
      setReviewNote("");
      await load();
      onDataChanged?.();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const handleDelete = async (id) => {
    try {
      await api.deleteLeave(id);
      notify("Leave request removed.", "info");
      await load();
      onDataChanged?.();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (form.end_date < form.start_date) {
      setErr("End date cannot be earlier than start date.");
      return;
    }
    setSaving(true);
    setErr("");
    try {
      await api.createLeave({ ...form, employee: Number(form.employee) });
      notify("Leave application submitted.", "success");
      setOpen(false);
      await load();
      onDataChanged?.();
    } catch (error) {
      setErr(error.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Requests</div>
            <div className="kpi-value tabular">{summary.total || 0}</div>
            <div className="kpi-sub">All leave types</div>
          </div>
          <div className="kpi-icon indigo"><Icons.calendar size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Pending Approval</div>
            <div className="kpi-value tabular">{summary.pending || 0}</div>
            <div className="kpi-sub">Awaiting manager review</div>
          </div>
          <div className="kpi-icon amber"><Icons.clock size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Approved</div>
            <div className="kpi-value tabular">{summary.approved || 0}</div>
            <div className="kpi-sub">Confirmed time off</div>
          </div>
          <div className="kpi-icon emerald"><Icons.check size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Rejected</div>
            <div className="kpi-value tabular">{summary.rejected || 0}</div>
            <div className="kpi-sub">Declined requests</div>
          </div>
          <div className="kpi-icon rose"><Icons.x size={22} /></div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h3>Leave Applications &amp; Approvals</h3>
            <p>Apply for leave, add reviewer notes, and approve or reject requests</p>
          </div>
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
            <div className="pill-tabs">
              {["", "Pending", "Approved", "Rejected"].map((st) => (
                <button
                  key={st || "all"}
                  type="button"
                  className={`pill-tab ${statusFilter === st ? "active" : ""}`}
                  onClick={() => setStatusFilter(st)}
                >
                  {st || "All"}
                </button>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setErr("");
                setForm({
                  employee: employees[0]?.id ? String(employees[0].id) : "",
                  leave_type: "Annual",
                  start_date: new Date().toISOString().slice(0, 10),
                  end_date: new Date().toISOString().slice(0, 10),
                  reason: "",
                });
                setOpen(true);
              }}
            >
              <Icons.plus size={15} /> Apply for Leave
            </button>
          </div>
        </div>

        {loading ? (
          <LoadingState label="Loading leave requests..." />
        ) : leaves.length === 0 ? (
          <EmptyState
            icon={Icons.calendar}
            title="No leave requests here"
            description="No requests match the selected filter."
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Type</th>
                  <th>Dates</th>
                  <th>Days</th>
                  <th>Reason &amp; Review</th>
                  <th>Status</th>
                  <th style={{ textAlign: "right" }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {leaves.map((lv) => (
                  <tr key={lv.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar initials={lv.initials} deptCode={lv.department_code} size="sm" />
                        <div>
                          <span className="person-name" style={{ cursor: "default" }}>{lv.employee_name}</span>
                          <span className="person-sub">{lv.employee_code} &middot; {lv.department_name}</span>
                        </div>
                      </div>
                    </td>
                    <td><span className="badge-neutral">{lv.leave_type}</span></td>
                    <td className="tabular">{formatDate(lv.start_date)} → {formatDate(lv.end_date)}</td>
                    <td className="tabular"><strong>{lv.total_days}d</strong></td>
                    <td style={{ maxWidth: 240 }}>
                      <div style={{ color: "#334155", fontSize: 13 }}>{lv.reason || "—"}</div>
                      {lv.reviewer_note && (
                        <div style={{ color: "#64748b", fontSize: 11.5, marginTop: 2 }}>
                          Note ({lv.reviewed_by || "HR"}): {lv.reviewer_note}
                        </div>
                      )}
                    </td>
                    <td><StatusBadge value={lv.status} /></td>
                    <td>
                      <div className="actions-cell">
                        <button
                          type="button"
                          className="btn btn-soft btn-sm"
                          onClick={() => {
                            setReviewTarget(lv);
                            setReviewNote(lv.reviewer_note || "");
                          }}
                        >
                          Review
                        </button>
                        <button type="button" className="icon-btn danger" title="Delete request" onClick={() => handleDelete(lv.id)}>
                          <Icons.trash size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Apply for Leave Modal */}
      <Modal
        open={open}
        size="sm"
        title="Apply for Leave"
        onClose={() => setOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" form="leaveForm" className="btn btn-primary" disabled={saving}>
              {saving ? "Submitting..." : "Submit Application"}
            </button>
          </>
        }
      >
        {err && <div className="error-banner">{err}</div>}
        <form id="leaveForm" onSubmit={handleCreate} style={{ display: "grid", gap: 14 }}>
          <div className="field">
            <label>Employee <span className="req">*</span></label>
            <select
              className="form-control"
              required
              value={form.employee}
              onChange={(e) => setForm((f) => ({ ...f, employee: e.target.value }))}
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.employee_code} — {emp.full_name}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Leave Type</label>
            <select className="form-control" value={form.leave_type} onChange={(e) => setForm((f) => ({ ...f, leave_type: e.target.value }))}>
              <option value="Annual">Annual</option>
              <option value="Sick">Sick</option>
              <option value="Casual">Casual</option>
              <option value="Parental">Parental</option>
              <option value="Unpaid">Unpaid</option>
            </select>
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Start Date <span className="req">*</span></label>
              <input type="date" className="form-control" required value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} />
            </div>
            <div className="field">
              <label>End Date <span className="req">*</span></label>
              <input type="date" className="form-control" required value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} />
            </div>
          </div>
          <div className="field">
            <label>Reason</label>
            <textarea className="form-control" rows={2} placeholder="Brief explanation..." value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} />
          </div>
        </form>
      </Modal>

      {/* Approve / Reject Review Modal */}
      <Modal
        open={Boolean(reviewTarget)}
        size="sm"
        title="Review Leave Request"
        subtitle={reviewTarget ? `${reviewTarget.employee_name} · ${reviewTarget.leave_type} (${reviewTarget.total_days} days)` : ""}
        onClose={() => setReviewTarget(null)}
        footer={
          <>
            <button type="button" className="btn btn-danger-soft" onClick={() => submitReview("Rejected")}>
              <Icons.x size={15} /> Reject
            </button>
            <button type="button" className="btn btn-primary" onClick={() => submitReview("Approved")}>
              <Icons.check size={15} /> Approve Leave
            </button>
          </>
        }
      >
        {reviewTarget && (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ fontSize: 13, color: "#475569" }}>
              <strong>Dates:</strong> {formatDate(reviewTarget.start_date)} to {formatDate(reviewTarget.end_date)}<br />
              <strong>Reason:</strong> {reviewTarget.reason || "No reason provided"}
            </div>
            <div className="field">
              <label>Reviewer Note (optional)</label>
              <textarea
                className="form-control"
                rows={2}
                placeholder="Add approval or rejection comment..."
                value={reviewNote}
                onChange={(e) => setReviewNote(e.target.value)}
              />
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
