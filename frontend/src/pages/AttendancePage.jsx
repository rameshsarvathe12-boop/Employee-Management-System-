import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api.js";
import { Icons } from "../components/Icons.jsx";
import { Avatar, EmptyState, LoadingState, Modal, StatusBadge } from "../components/UI.jsx";

export default function AttendancePage({ notify, onDataChanged }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [statusFilter, setStatusFilter] = useState("");
  const [search, setSearch] = useState("");
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState({});
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);

  const [markOpen, setMarkOpen] = useState(false);
  const [form, setForm] = useState({
    employee: "",
    date: new Date().toISOString().slice(0, 10),
    status: "Present",
    check_in: "09:00",
    check_out: "17:30",
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [attRes, empRes] = await Promise.all([
        api.getAttendance({ date, status: statusFilter, q: search }),
        api.getEmployees({}),
      ]);
      setRecords(attRes.results || []);
      setSummary(attRes.summary || {});
      setEmployees(empRes.results || []);
    } catch (e) {
      notify(e.message, "error");
    } finally {
      setLoading(false);
    }
  }, [date, statusFilter, search, notify]);

  useEffect(() => {
    load();
  }, [load]);

  const handleBulk = async (targetStatus) => {
    try {
      const res = await api.bulkAttendance({ date, status: targetStatus, notes: `Marked ${targetStatus} for ${date}` });
      notify(res.message, "success");
      await load();
      onDataChanged?.();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const quickUpdate = async (rec, newStatus) => {
    try {
      await api.saveAttendance({
        employee: rec.employee,
        date: rec.date,
        status: newStatus,
        check_in: newStatus === "Absent" ? "" : rec.check_in || "09:00",
        check_out: newStatus === "Absent" ? "" : rec.check_out || "17:30",
        notes: rec.notes || "",
      });
      notify(`${rec.employee_name} marked ${newStatus}.`, "success");
      await load();
      onDataChanged?.();
    } catch (e) {
      notify(e.message, "error");
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.saveAttendance({
        ...form,
        employee: Number(form.employee),
        check_in: form.status === "Absent" ? "" : form.check_in,
        check_out: form.status === "Absent" ? "" : form.check_out,
      });
      notify("Attendance saved successfully.", "success");
      setMarkOpen(false);
      await load();
      onDataChanged?.();
    } catch (error) {
      notify(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <section className="kpi-grid">
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Logged Today</div>
            <div className="kpi-value tabular">{summary.total || 0}</div>
            <div className="kpi-sub">{summary.present || 0} present &middot; {summary.remote || 0} remote</div>
          </div>
          <div className="kpi-icon indigo"><Icons.clock size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Total Hours</div>
            <div className="kpi-value tabular">{summary.total_hours || 0}h</div>
            <div className="kpi-sub">Combined logged working time</div>
          </div>
          <div className="kpi-icon emerald"><Icons.check size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Avg Working Hours</div>
            <div className="kpi-value tabular">{summary.avg_hours || 0}h</div>
            <div className="kpi-sub">Per checked-in employee</div>
          </div>
          <div className="kpi-icon sky"><Icons.chart size={22} /></div>
        </div>
        <div className="kpi-card">
          <div>
            <div className="kpi-label">Absences / Late</div>
            <div className="kpi-value tabular">{(summary.absent || 0) + (summary.late || 0)}</div>
            <div className="kpi-sub">{summary.absent || 0} absent &middot; {summary.late || 0} late</div>
          </div>
          <div className="kpi-icon rose"><Icons.calendar size={22} /></div>
        </div>
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h3>Daily Attendance, Working Hours &amp; Absences</h3>
            <p>Track check-in/out times, auto-calculated hours, and absence statuses</p>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn btn-success-soft btn-sm" onClick={() => handleBulk("Present")}>
              Mark All Present
            </button>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => handleBulk("Remote")}>
              Mark All Remote
            </button>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => {
                setForm({
                  employee: employees[0]?.id ? String(employees[0].id) : "",
                  date,
                  status: "Present",
                  check_in: "09:00",
                  check_out: "17:30",
                  notes: "",
                });
                setMarkOpen(true);
              }}
            >
              <Icons.plus size={15} /> Log Attendance
            </button>
          </div>
        </div>

        <div className="toolbar">
          <div className="search-box">
            <Icons.search size={16} />
            <input className="form-control" placeholder="Search employee or notes..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <input type="date" className="form-control compact" value={date} onChange={(e) => setDate(e.target.value)} />
          <select className="form-control compact" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">All Statuses</option>
            <option value="Present">Present</option>
            <option value="Remote">Remote</option>
            <option value="Late">Late</option>
            <option value="Half Day">Half Day</option>
            <option value="Absent">Absent</option>
          </select>
        </div>

        {loading ? (
          <LoadingState label="Loading attendance..." />
        ) : records.length === 0 ? (
          <EmptyState
            icon={Icons.clock}
            title="No attendance records for this date"
            description="Click 'Mark All Present' to log active staff in one click."
            action={
              <button type="button" className="btn btn-primary btn-sm" onClick={() => handleBulk("Present")}>
                Mark All Present
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Check-In</th>
                  <th>Check-Out</th>
                  <th>Working Hours</th>
                  <th>Status</th>
                  <th>Notes</th>
                  <th style={{ textAlign: "right" }}>Quick Mark</th>
                </tr>
              </thead>
              <tbody>
                {records.map((rec) => (
                  <tr key={rec.id}>
                    <td>
                      <div className="person-cell">
                        <Avatar initials={rec.initials} deptCode={rec.department_code} size="sm" />
                        <div>
                          <span className="person-name" style={{ cursor: "default" }}>{rec.employee_name}</span>
                          <span className="person-sub">{rec.employee_code} &middot; {rec.department_name}</span>
                        </div>
                      </div>
                    </td>
                    <td className="mono">{rec.check_in || "—"}</td>
                    <td className="mono">{rec.check_out || "—"}</td>
                    <td className="tabular">
                      <strong>{rec.working_hours > 0 ? `${rec.working_hours} hrs` : "—"}</strong>
                    </td>
                    <td><StatusBadge value={rec.status} /></td>
                    <td style={{ color: "#64748b" }}>{rec.notes || "—"}</td>
                    <td>
                      <div className="actions-cell">
                        <select
                          className="form-control"
                          style={{ width: 120, padding: "5px 8px", fontSize: 12.5 }}
                          value={rec.status}
                          onChange={(e) => quickUpdate(rec, e.target.value)}
                        >
                          <option value="Present">Present</option>
                          <option value="Remote">Remote</option>
                          <option value="Late">Late</option>
                          <option value="Half Day">Half Day</option>
                          <option value="Absent">Absent</option>
                        </select>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal
        open={markOpen}
        size="sm"
        title="Log Attendance Entry"
        subtitle="Existing entry for the same employee & date will be updated."
        onClose={() => setMarkOpen(false)}
        footer={
          <>
            <button type="button" className="btn btn-secondary" onClick={() => setMarkOpen(false)}>Cancel</button>
            <button type="submit" form="attForm" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving..." : "Save Log"}
            </button>
          </>
        }
      >
        <form id="attForm" onSubmit={handleSave} style={{ display: "grid", gap: 14 }}>
          <div className="field">
            <label>Employee <span className="req">*</span></label>
            <select className="form-control" required value={form.employee} onChange={(e) => setForm((f) => ({ ...f, employee: e.target.value }))}>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>{emp.employee_code} — {emp.full_name}</option>
              ))}
            </select>
          </div>
          <div className="form-grid">
            <div className="field">
              <label>Date <span className="req">*</span></label>
              <input type="date" className="form-control" required value={form.date} onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))} />
            </div>
            <div className="field">
              <label>Status</label>
              <select className="form-control" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value }))}>
                <option value="Present">Present</option>
                <option value="Remote">Remote</option>
                <option value="Late">Late</option>
                <option value="Half Day">Half Day</option>
                <option value="Absent">Absent</option>
              </select>
            </div>
          </div>
          {form.status !== "Absent" && (
            <div className="form-grid">
              <div className="field">
                <label>Check-In</label>
                <input type="time" className="form-control" value={form.check_in} onChange={(e) => setForm((f) => ({ ...f, check_in: e.target.value }))} />
              </div>
              <div className="field">
                <label>Check-Out</label>
                <input type="time" className="form-control" value={form.check_out} onChange={(e) => setForm((f) => ({ ...f, check_out: e.target.value }))} />
              </div>
            </div>
          )}
          <div className="field">
            <label>Notes</label>
            <input className="form-control" placeholder="Optional note..." value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} />
          </div>
        </form>
      </Modal>
    </div>
  );
}
